use serde::Serialize;
use std::fs;
use std::path::Path;
use std::sync::OnceLock;

use regex::Regex;

#[derive(Serialize, Clone, Debug, Default, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ScanPort {
    pub port: String,
    pub proto: String,
    pub service: String,
    pub version: String,
}

#[derive(Serialize, Clone, Debug, Default, PartialEq)]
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

pub fn parse_xml(content: &str) -> Result<Vec<ScanHost>, String> {
  let doc = roxmltree::Document::parse(content).map_err(|e| e.to_string())?;
  let mut hosts = vec![];
  for host in doc.descendants().filter(|n| n.has_tag_name("host")) {
    let state_up = host
      .children()
      .find(|n| n.has_tag_name("status"))
      .and_then(|n| n.attribute("state"))
      .map(|s| s == "up")
      .unwrap_or(true);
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
        .map(|s| s == "open")
        .unwrap_or(false);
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

fn gnmap_re() -> &'static Regex {
  static R: OnceLock<Regex> = OnceLock::new();
  R.get_or_init(|| Regex::new(r"Host:\s+(\S+)\s+\(([^)]*)\)\s+Ports:\s+(.+)").unwrap())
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

pub fn parse_file(path: &Path) -> Result<Vec<ScanHost>, String> {
  let content = fs::read_to_string(path).map_err(|e| e.to_string())?;
  let ext = path.extension().and_then(|e| e.to_str()).unwrap_or("").to_lowercase();
  if ext == "xml" || content.trim_start().starts_with("<?xml") || content.contains("<nmaprun") {
      return parse_xml(&content);
  }
  if ext == "gnmap" || content.contains("Host:") && content.contains("Ports:") {
      return Ok(parse_gnmap(&content));
  }
  parse_xml(&content)
}
