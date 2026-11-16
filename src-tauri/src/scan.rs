use crate::error::AppError;
use serde::Serialize;
use std::fs;
use std::path::Path;
use std::sync::OnceLock;

use regex::Regex;

#[derive(Serialize, Clone, Debug, Default, PartialEq, specta::Type)]
#[serde(rename_all = "camelCase")]
pub struct ScanPort {
    pub port: String,
    pub proto: String,
    pub service: String,
    pub version: String,
}

#[derive(Serialize, Clone, Debug, Default, PartialEq, specta::Type)]
#[serde(rename_all = "camelCase")]
pub struct ScanHost {
  pub ip: String,
  pub hostname: String,
  pub os: String,
  pub ports: Vec<ScanPort>,
}

fn os_family(text: &str) -> String {
  let t = text.to_lowercase();
  if t.contains("windows") {
    "windows".into()
  } else if t.contains("linux") || t.contains("unix") {
    "linux".into()
  } else {
    String::new()
  }
}

pub fn parse_xml(content: &str) -> Result<Vec<ScanHost>, AppError> {
  let doc = roxmltree::Document::parse(content).map_err(|e| AppError::Other(e.to_string()))?;
  let mut hosts = vec![];
  for host in doc.descendants().filter(|n| n.has_tag_name("host")) {
    let state_up = host
      .children()
      .find(|n| n.has_tag_name("status"))
      .and_then(|n| n.attribute("state"))
      .is_none_or(|s| s == "up");
    if !state_up {
      continue;
    }
    let mut h = ScanHost::default();
    for addr in host.children().filter(|n| n.has_tag_name("address")) {
      let kind = addr.attribute("addrtype").unwrap_or("");
      if kind == "ipv4" || kind == "ipv6" {
        h.ip = addr.attribute("addr").unwrap_or("").to_string();
      }
    }
    if let Some(hn) = host
      .descendants()
      .find(|n| n.has_tag_name("hostname"))
      .and_then(|n| n.attribute("name"))
    {
      h.hostname = hn.to_string();
    }
    if let Some(osmatch) = host
      .descendants()
      .find(|n| n.has_tag_name("osmatch"))
      .and_then(|n| n.attribute("name"))
    {
      h.os = os_family(osmatch);
    }
    for port in host.descendants().filter(|n| n.has_tag_name("port")) {
      let open = port
        .children()
        .find(|n| n.has_tag_name("state"))
        .and_then(|n| n.attribute("state"))
        .is_some_and(|s| s == "open");
      if !open {
        continue;
      }
      let service = port.children().find(|n| n.has_tag_name("service"));
      let name = service.and_then(|s| s.attribute("name")).unwrap_or("").to_string();
      let version = service
        .map(|s| {
          [s.attribute("product"), s.attribute("version"), s.attribute("extrainfo")]
            .into_iter()
            .flatten()
            .collect::<Vec<_>>()
            .join(" ")
        })
        .unwrap_or_default();
      if h.os.is_empty() {
        h.os = os_family(&format!("{name} {version}"));
      }
      h.ports.push(ScanPort {
        port: port.attribute("portid").unwrap_or("").to_string(),
        proto: port.attribute("protocol").unwrap_or("").to_string(),
        service: name,
        version: version.trim().to_string(),
      });
    }
    if !h.ip.is_empty() {
      hosts.push(h);
    }
  }
  Ok(hosts)
}

// The pattern is a compile-time constant and cannot fail to parse.
#[allow(clippy::expect_used)]
fn gnmap_re() -> &'static Regex {
  static R: OnceLock<Regex> = OnceLock::new();
  R.get_or_init(|| Regex::new(r"Host:\s+(\S+)\s+\(([^)]*)\)\s+Ports:\s+(.+)").expect("valid static regex"))
}

pub fn parse_gnmap(content: &str) -> Vec<ScanHost> {
  let mut hosts = vec![];
  for line in content.lines() {
    let Some(c) = gnmap_re().captures(line) else {
      continue;
    };
    let mut h = ScanHost {
      ip: c[1].to_string(),
      hostname: c[2].to_string(),
      ..Default::default()
    };
    for entry in c[3].split(',') {
      let f: Vec<&str> = entry.trim().split('/').collect();
      if f.len() < 5 || f[1] != "open" {
        continue;
      }
      let version = f.get(6).copied().unwrap_or("").replace('|', " ");
      if h.os.is_empty() {
        h.os = os_family(&format!("{} {version}", f.get(4).copied().unwrap_or("")));
      }
      h.ports.push(ScanPort {
        port: f[0].to_string(),
        proto: f[2].to_string(),
        service: f.get(4).copied().unwrap_or("").to_string(),
        version: version.trim().to_string(),
      });
    }
    if !h.ports.is_empty() {
      hosts.push(h);
    }
  }
  hosts
}

pub fn parse_file(path: &Path) -> Result<Vec<ScanHost>, AppError> {
  let content = fs::read_to_string(path).map_err(|e| AppError::Other(e.to_string()))?;
  let ext = path.extension().and_then(|e| e.to_str()).unwrap_or("").to_lowercase();
  if ext == "xml" || content.trim_start().starts_with("<?xml") || content.contains("<nmaprun") {
      return parse_xml(&content);
  }
  if ext == "gnmap" || content.contains("Host:") && content.contains("Ports:") {
      return Ok(parse_gnmap(&content));
  }
  parse_xml(&content)
}

#[cfg(test)]
mod tests {
  use super::*;

  const XML: &str = r#"<?xml version="1.0"?><nmaprun>
      <host><status state="up"/><address addr="172.16.50.10" addrtype="ipv4"/>
        <hostnames><hostname name="web01.corp.com"/></hostnames>
        <ports>
          <port protocol="tcp" portid="80"><state state="open"/><service name="http" product="Apache httpd" version="2.4.52"/></port>
          <port protocol="tcp" portid="445"><state state="open"/><service name="microsoft-ds"/></port>
          <port protocol="tcp" portid="23"><state state="closed"/><service name="telnet"/></port>
        </ports>
        <os><osmatch name="Microsoft Windows Server 2019"/></os>
      </host>
      <host><status state="down"/><address addr="172.16.50.11" addrtype="ipv4"/></host>
    </nmaprun>"#;

  #[test]
  fn parses_nmap_xml() {
    let hosts = parse_xml(XML).unwrap();
    assert_eq!(hosts.len(), 1);
    let h = &hosts[0];
    assert_eq!(h.ip, "172.16.50.10");
    assert_eq!(h.hostname, "web01.corp.com");
    assert_eq!(h.os, "windows");
    assert_eq!(h.ports.len(), 2);
    assert_eq!(h.ports[0], ScanPort { port: "80".into(), proto: "tcp".into(), service: "http".into(), version: "Apache httpd 2.4.52".into() });
    assert_eq!(h.ports[1].service, "microsoft-ds");
  }

  #[test]
  fn parses_gnmap() {
    let g = "Host: 10.10.10.5 (dc01.corp.com)\tPorts: 88/open/tcp//kerberos-sec///, 445/open/tcp//microsoft-ds///, 3389/closed/tcp//ms-wbt-server///\n";
    let hosts = parse_gnmap(g);
    assert_eq!(hosts.len(), 1);
    assert_eq!(hosts[0].ip, "10.10.10.5");
    assert_eq!(hosts[0].hostname, "dc01.corp.com");
    assert_eq!(hosts[0].ports.len(), 2);
    assert_eq!(hosts[0].ports[0].service, "kerberos-sec");
  }
}
