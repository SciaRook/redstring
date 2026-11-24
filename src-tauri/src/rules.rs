use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::fs;
use std::path::Path;

pub const SERVICE_MAP: &str = include_str!("../../rules/service-map.yaml");

pub const BUNDLED: &[(&str, &str)] = &[
  ("enumeration.yaml", include_str!("../../rules/enumeration.yaml")),
  ("web.yaml", include_str!("../../rules/web.yaml")),
  ("exploits-evasion.yaml", include_str!("../../rules/exploits-evasion.yaml")),
  ("passwords.yaml", include_str!("../../rules/passwords.yaml")),
  ("privesc-windows.yaml", include_str!("../../rules/privesc-windows.yaml")),
  ("privesc-linux.yaml", include_str!("../../rules/privesc-linux.yaml")),
  ("pivoting.yaml", include_str!("../../rules/pivoting.yaml")),
  ("active-directory.yaml", include_str!("../../rules/active-directory.yaml")),
  ("ad-attacks.yaml", include_str!("../../rules/ad-attacks.yaml")),
  ("services-extra.yaml", include_str!("../../rules/services-extra.yaml")),
  ("cloud.yaml", include_str!("../../rules/cloud.yaml")),
  ("metasploit.yaml", include_str!("../../rules/metasploit.yaml")),
];

#[derive(Serialize, Deserialize, Clone, Debug, Default, specta::Type)]
#[serde(default, rename_all = "camelCase")]
pub struct Step {
  pub on: String,
  pub label: String,
  pub cmd: String,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default, specta::Type)]
#[serde(default, rename_all = "camelCase")]
pub struct Tunnel {
  pub tool: String,
  pub kind: String,
  pub from: String,
  pub to: String,
  pub listen: String,
  pub dest: String,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(default, rename_all = "camelCase")]
pub struct Rule {
  pub id: String,
  pub category: String,
  pub title: String,
  pub description: String,
  pub roles: Vec<String>,
  pub inputs: BTreeMap<String, serde_yaml::Value>,
  #[serde(alias = "run_on")]
  pub run_on: String,
  pub when: String,
  pub command: String,
  pub steps: Vec<Step>,
  pub tunnel: Option<Tunnel>,
  pub source: String,
  pub tags: Vec<String>,
  pub origin: String,
}

#[derive(Serialize, Clone, Debug, specta::Type)]
#[serde(rename_all = "camelCase")]
pub struct RuleOut {
  pub id: String,
  pub category: String,
  pub title: String,
  pub description: String,
  pub roles: Vec<String>,
  pub inputs: BTreeMap<String, String>,
  pub when: String,
  pub steps: Vec<Step>,
  pub tunnel: Option<Tunnel>,
  pub source: String,
  pub tags: Vec<String>,
  pub origin: String,
}

#[derive(Serialize, Clone, Debug, Default, specta::Type)]
#[serde(rename_all = "camelCase")]
pub struct RuleSet {
  pub rules: Vec<RuleOut>,
  pub errors: Vec<String>,
}

fn yaml_to_string(v: &serde_yaml::Value) -> String {
  match v {
    serde_yaml::Value::String(s) => s.clone(),
    serde_yaml::Value::Number(n) => n.to_string(),
    serde_yaml::Value::Bool(b) => b.to_string(),
    serde_yaml::Value::Null => String::new(),
    other => serde_yaml::to_string(other).unwrap_or_default().trim().to_string(),
  }
}

fn normalize(r: Rule) -> RuleOut {
  let mut steps = r.steps;
  if !r.command.trim().is_empty() {
    steps.insert(0, Step { on: r.run_on.clone(), label: String::new(), cmd: r.command.trim_end().to_string() });
  }
  for s in &mut steps {
    s.cmd = s.cmd.trim_end().to_string();
    if s.on.is_empty() {
      s.on = if r.run_on.is_empty() { "attacker".into() } else { r.run_on.clone() };
    }
  }
  RuleOut {
    id: r.id,
    category: r.category,
    title: r.title,
    description: r.description,
    roles: r.roles,
    inputs: r.inputs.iter().map(|(k, v)| (k.clone(), yaml_to_string(v))).collect(),
    when: r.when,
    steps,
    tunnel: r.tunnel,
    source: r.source,
    tags: r.tags,
    origin: r.origin,
  }
}

#[derive(Serialize, Deserialize, Clone, Debug, Default, specta::Type)]
#[serde(default, rename_all = "camelCase")]
pub struct ServiceEntry {
  pub port: String,
  pub service: String,
  pub label: String,
  pub rules: Vec<String>,
  pub checklist: Vec<String>,
}

pub fn load_service_map() -> Vec<ServiceEntry> {
  serde_yaml::from_str(SERVICE_MAP).unwrap_or_default()
}

pub fn parse(file: &str, text: &str, origin: &str) -> Result<Vec<Rule>, String> {
  let mut rules: Vec<Rule> = serde_yaml::from_str(text).map_err(|e| format!("{file}: {e}"))?;
  for r in &mut rules {
    if r.id.is_empty() || r.title.is_empty() {
      return Err(format!("{file}: rule without id or title"));
    }
    if r.command.trim().is_empty() && r.steps.is_empty() {
      return Err(format!("{file}: rule {} has no command or steps", r.id));
    }
    r.origin = origin.to_string();
  }
  Ok(rules)
}

pub fn load(user_dir: &Path) -> RuleSet {
  let mut set = RuleSet::default();
  let mut by_id: BTreeMap<String, usize> = BTreeMap::new();
  let mut all: Vec<Rule> = vec![];
  let mut push = |rules: Vec<Rule>, all: &mut Vec<Rule>| {
    for r in rules {
      if let Some(&i) = by_id.get(&r.id) {
        all[i] = r;
      } else {
        by_id.insert(r.id.clone(), all.len());
        all.push(r);
      }
    }
  };
  for (name, text) in BUNDLED {
    match parse(name, text, "bundled") {
      Ok(r) => push(r, &mut all),
      Err(e) => set.errors.push(e),
    }
  }
  if let Ok(rd) = fs::read_dir(user_dir) {
    let mut files: Vec<_> = rd
      .flatten()
      .map(|e| e.path())
      .filter(|p| p.extension().is_some_and(|x| x == "yaml" || x == "yml"))
      .collect();
    files.sort();
    for p in files {
      let name = p.file_name().unwrap_or_default().to_string_lossy().into_owned();
      match fs::read_to_string(&p).map_err(|e| e.to_string()).and_then(|t| parse(&name, &t, "user")) {
        Ok(r) => push(r, &mut all),
        Err(e) => set.errors.push(e),
      }
    }
  }
  set.rules = all.into_iter().map(normalize).collect();
  set
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn bundled_rules_parse() {
    let set = load(Path::new("does-not-exist"));
    assert!(set.errors.is_empty(), "{:?}", set.errors);
    assert!(set.rules.len() > 50);
    let mut ids = std::collections::HashSet::new();
    for r in &set.rules {
      assert!(ids.insert(r.id.clone()), "duplicate id {}", r.id);
      assert!(!r.steps.is_empty());
    }
  }

  #[test]
  fn service_map_references_existing_rules() {
    let set = load(Path::new("none"));
    let ids: std::collections::HashSet<_> = set.rules.iter().map(|r| r.id.as_str()).collect();
    let map = load_service_map();
    assert!(map.len() > 10);
    for entry in &map {
      assert!(!entry.port.is_empty() && !entry.label.is_empty());
      for rid in &entry.rules {
        assert!(ids.contains(rid.as_str()), "service-map references missing rule {rid}");
      }
    }
  }

  #[test]
  fn user_rules_override_bundled() {
    let tmp = tempfile::tempdir().unwrap();
    fs::write(
      tmp.path().join("mine.yaml"),
      "- id: ssh-local-forward\n  category: pivoting\n  title: Mine\n  command: echo {{x}}\n",
    )
    .unwrap();
    fs::write(tmp.path().join("broken.yaml"), "- id: [").unwrap();
    let set = load(tmp.path());
    let r = set.rules.iter().find(|r| r.id == "ssh-local-forward").unwrap();
    assert_eq!(r.title, "Mine");
    assert_eq!(r.origin, "user");
    assert_eq!(r.steps[0].on, "attacker");
    assert_eq!(set.errors.len(), 1);
  }
}
