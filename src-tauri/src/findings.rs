use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::fs;
use std::path::Path;

pub const BUNDLED: &[(&str, &str)] = &[("common.yaml", include_str!("../../findings/common.yaml"))];

#[derive(Serialize, Deserialize, Clone, Debug, Default, specta::Type)]
#[serde(default, rename_all = "camelCase")]
pub struct Template {
  pub id: String,
  pub title: String,
  pub severity: String,
  pub description: String,
  pub remediation: String,
  pub cwe: String,
  pub cve: String,
  pub references: Vec<String>,
  pub cvss: String,
  pub origin: String,
}

#[derive(Serialize, Clone, Debug, Default, specta::Type)]
#[serde(rename_all = "camelCase")]
pub struct Library {
  pub templates: Vec<Template>,
  pub errors: Vec<String>,
}

fn parse(file: &str, text: &str, origin: &str) -> Result<Vec<Template>, String> {
  let mut items: Vec<Template> = serde_yaml::from_str(text).map_err(|e| format!("{file}: {e}"))?;
  for t in &mut items {
    if t.id.is_empty() || t.title.is_empty() {
      return Err(format!("{file}: template without id or title"));
    }
    t.origin = origin.to_string();
  }
  Ok(items)
}

pub fn load(user_dir: &Path) -> Library {
  let mut lib = Library::default();
  let mut by_id: BTreeMap<String, usize> = BTreeMap::new();
  let mut all: Vec<Template> = vec![];
  let mut push = |items: Vec<Template>, all: &mut Vec<Template>| {
    for t in items {
      if let Some(&i) = by_id.get(&t.id) {
        all[i] = t;
      } else {
        by_id.insert(t.id.clone(), all.len());
        all.push(t);
      }
    }
  };
  for (name, text) in BUNDLED {
    match parse(name, text, "bundled") {
      Ok(t) => push(t, &mut all),
      Err(e) => lib.errors.push(e),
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
        Ok(t) => push(t, &mut all),
        Err(e) => lib.errors.push(e),
      }
    }
  }
  lib.templates = all;
  lib
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn bundled_templates_parse() {
    let lib = load(Path::new("does-not-exist"));
    assert!(lib.errors.is_empty(), "{:?}", lib.errors);
    assert!(lib.templates.len() >= 5);
    let mut ids = std::collections::HashSet::new();
    for t in &lib.templates {
      assert!(ids.insert(t.id.clone()), "duplicate id {}", t.id);
      assert!(!t.description.is_empty());
    }
  }

  #[test]
  fn user_templates_override_bundled() {
    let tmp = tempfile::tempdir().unwrap();
    fs::write(tmp.path().join("mine.yaml"), "- id: sql-injection\n  title: Mine\n  severity: low\n").unwrap();
    fs::write(tmp.path().join("broken.yaml"), "- id: [").unwrap();
    let lib = load(tmp.path());
    let t = lib.templates.iter().find(|t| t.id == "sql-injection").unwrap();
    assert_eq!(t.title, "Mine");
    assert_eq!(t.origin, "user");
    assert_eq!(lib.errors.len(), 1);
  }
}
