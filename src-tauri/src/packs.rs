use crate::error::AppError;
use crate::settings::plugins_dir;
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct Manifest {
  pub id: String,
  pub name: String,
  pub version: String,
  pub kind: String,
  pub author: String,
  pub description: String,
  pub capabilities: Vec<String>,
}

#[derive(Clone, Debug)]
pub struct PackInfo {
  pub manifest: Manifest,
  pub dir: PathBuf,
  pub error: Option<String>,
}

// A discovered pack flattened for the management view; error is set for a pack
// whose manifest could not be read or parsed.
#[derive(Serialize, Clone, Debug, specta::Type)]
#[serde(rename_all = "camelCase")]
pub struct PackSummary {
  pub id: String,
  pub name: String,
  pub version: String,
  pub kind: String,
  pub author: String,
  pub description: String,
  pub capabilities: Vec<String>,
  pub dir: String,
  pub error: Option<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default, specta::Type)]
#[serde(rename_all = "camelCase", default)]
pub struct PayloadEntry {
  pub id: String,
  pub group: String,
  pub label: String,
  pub platform: String,
  pub template: String,
  pub encodable: bool,
  pub pack: String,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct SourceEntry {
  pub id: String,
  pub name: String,
  pub url: String,
  pub license: String,
}

fn discover_in(root: &Path) -> Vec<PackInfo> {
  let mut out = vec![];
  let Ok(rd) = fs::read_dir(root) else {
    return out;
  };
  for entry in rd.flatten() {
    if !entry.file_type().map(|t| t.is_dir()).unwrap_or(false) {
      continue;
    }
    let dir = entry.path();
    out.push(match fs::read_to_string(dir.join("pack.yaml")) {
      Ok(text) => match serde_yaml::from_str::<Manifest>(&text) {
        Ok(manifest) => PackInfo { manifest, dir, error: None },
        Err(e) => PackInfo { manifest: Manifest::default(), dir, error: Some(e.to_string()) },
      },
      Err(e) => PackInfo { manifest: Manifest::default(), dir, error: Some(e.to_string()) },
    });
  }
  out
}

pub fn load_payloads() -> Vec<PayloadEntry> {
  load_payloads_in(&plugins_dir())
}

fn load_payloads_in(root: &Path) -> Vec<PayloadEntry> {
  let mut out = vec![];
  for info in discover_in(root) {
    if info.error.is_some() || info.manifest.kind != "payload" {
      continue;
    }
    let Ok(text) = fs::read_to_string(info.dir.join("payloads.yaml")) else {
      continue;
    };
    let Ok(mut entries) = serde_yaml::from_str::<Vec<PayloadEntry>>(&text) else {
      continue;
    };
    for e in &mut entries {
      e.pack = info.manifest.id.clone();
    }
    out.extend(entries);
  }
  out
}

pub fn load_sources() -> Vec<SourceEntry> {
  load_sources_in(&plugins_dir())
}

fn load_sources_in(root: &Path) -> Vec<SourceEntry> {
  let mut out = vec![];
  for info in discover_in(root) {
    if info.error.is_some() || info.manifest.kind != "reference" {
      continue;
    }
    let Ok(text) = fs::read_to_string(info.dir.join("sources.yaml")) else {
      continue;
    };
    let Ok(entries) = serde_yaml::from_str::<Vec<SourceEntry>>(&text) else {
      continue;
    };
    out.extend(entries);
  }
  out
}

const EXAMPLE_MANIFEST: &str = include_str!("../../examples/payload-pack/pack.yaml");
const EXAMPLE_PAYLOADS: &str = include_str!("../../examples/payload-pack/payloads.yaml");

pub fn create_example() -> Result<PathBuf, AppError> {
  create_example_in(&plugins_dir())
}

fn create_example_in(root: &Path) -> Result<PathBuf, AppError> {
  let dir = root.join("example-pack");
  if dir.exists() {
    return Err(AppError::Invalid("the example pack already exists".into()));
  }
  fs::create_dir_all(&dir)?;
  fs::write(dir.join("pack.yaml"), EXAMPLE_MANIFEST)?;
  fs::write(dir.join("payloads.yaml"), EXAMPLE_PAYLOADS)?;
  Ok(dir)
}

pub fn summaries() -> Vec<PackSummary> {
  summaries_in(&plugins_dir())
}

fn summaries_in(root: &Path) -> Vec<PackSummary> {
  discover_in(root)
    .into_iter()
    .map(|info| PackSummary {
      id: info.manifest.id,
      name: info.manifest.name,
      version: info.manifest.version,
      kind: info.manifest.kind,
      author: info.manifest.author,
      description: info.manifest.description,
      capabilities: info.manifest.capabilities,
      dir: info.dir.to_string_lossy().into_owned(),
      error: info.error,
    })
    .collect()
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn loads_payloads_from_a_pack() {
    let tmp = tempfile::tempdir().unwrap();
    let pack = tmp.path().join("my-payloads");
    fs::create_dir_all(&pack).unwrap();
    fs::write(pack.join("pack.yaml"), "id: my-payloads\nname: Mine\nversion: 1.0.0\nkind: payload\n").unwrap();
    fs::write(
      pack.join("payloads.yaml"),
      "- id: rev-custom\n  group: reverse\n  label: Custom\n  platform: linux\n  template: \"nc {{lhost}} {{lport}}\"\n  encodable: true\n",
    )
    .unwrap();

    let got = load_payloads_in(tmp.path());
    assert_eq!(got.len(), 1);
    assert_eq!(got[0].id, "rev-custom");
    assert_eq!(got[0].group, "reverse");
    assert_eq!(got[0].pack, "my-payloads");
  }

  #[test]
  fn loads_sources_from_a_pack() {
    let tmp = tempfile::tempdir().unwrap();
    let pack = tmp.path().join("my-refs");
    fs::create_dir_all(&pack).unwrap();
    fs::write(pack.join("pack.yaml"), "id: my-refs\nname: Mine\nversion: 1.0.0\nkind: reference\n").unwrap();
    fs::write(
      pack.join("sources.yaml"),
      "- id: myrepo\n  name: My Repo\n  url: https://example.com/repo\n  license: MIT\n",
    )
    .unwrap();

    let got = load_sources_in(tmp.path());
    assert_eq!(got.len(), 1);
    assert_eq!(got[0].id, "myrepo");
    assert_eq!(got[0].url, "https://example.com/repo");
  }

  #[test]
  fn creates_a_loadable_example_pack() {
    let tmp = tempfile::tempdir().unwrap();
    let dir = create_example_in(tmp.path()).unwrap();
    assert!(dir.join("pack.yaml").is_file());
    assert!(dir.join("payloads.yaml").is_file());
    assert!(load_payloads_in(tmp.path()).iter().any(|p| p.id == "example-reverse"));
    assert!(create_example_in(tmp.path()).is_err());
  }

  #[test]
  fn summaries_report_manifest_and_errors() {
    let tmp = tempfile::tempdir().unwrap();
    let good = tmp.path().join("good");
    fs::create_dir_all(&good).unwrap();
    fs::write(good.join("pack.yaml"), "id: good\nname: Good\nversion: 1.0.0\nkind: payload\n").unwrap();
    let bad = tmp.path().join("bad");
    fs::create_dir_all(&bad).unwrap();
    fs::write(bad.join("pack.yaml"), "::: not yaml :::").unwrap();

    let s = summaries_in(tmp.path());
    assert_eq!(s.len(), 2);
    let good = s.iter().find(|x| x.id == "good").unwrap();
    assert!(good.error.is_none());
    assert_eq!(good.kind, "payload");
    assert!(s.iter().any(|x| x.id.is_empty() && x.error.is_some()));
  }

  #[test]
  fn skips_non_payload_and_broken_packs() {
    let tmp = tempfile::tempdir().unwrap();
    let a = tmp.path().join("theme");
    fs::create_dir_all(&a).unwrap();
    fs::write(a.join("pack.yaml"), "id: t\nname: T\nversion: 1\nkind: theme\n").unwrap();
    let b = tmp.path().join("broken");
    fs::create_dir_all(&b).unwrap();
    fs::write(b.join("pack.yaml"), "::: not yaml :::").unwrap();
    assert!(load_payloads_in(tmp.path()).is_empty());
  }
}
