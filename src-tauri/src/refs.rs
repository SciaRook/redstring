use crate::error::AppError;
use crate::settings::config_dir;
use serde::Serialize;
use std::fs;
use std::path::PathBuf;
use std::process::Command;

pub struct Source {
  pub id: &'static str,
  pub name: &'static str,
  pub url: &'static str,
  pub license: &'static str,
}

pub const SOURCES: &[Source] = &[
  Source {
    id: "payloadsallthethings",
    name: "PayloadsAllTheThings",
    url: "https://github.com/swisskyrepo/PayloadsAllTheThings",
    license: "MIT",
  },
  Source {
    id: "internalallthethings",
    name: "InternalAllTheThings",
    url: "https://github.com/swisskyrepo/InternalAllTheThings",
    license: "MIT",
  },
  Source {
    id: "gtfobins",
    name: "GTFOBins",
    url: "https://github.com/GTFOBins/GTFOBins.github.io",
    license: "GPL-3.0",
  },
  Source {
    id: "hacktricks",
    name: "HackTricks",
    url: "https://github.com/HackTricks-wiki/hacktricks",
    license: "see repo, non-commercial attribution",
  },
];

#[derive(Serialize, Clone, Debug, specta::Type)]
#[serde(rename_all = "camelCase")]
pub struct SourceStatus {
  pub id: String,
  pub name: String,
  pub url: String,
  pub license: String,
  pub synced: bool,
  pub files: usize,
}

pub fn reference_root() -> PathBuf {
  config_dir().join("reference")
}

struct SourceDef {
  id: String,
  name: String,
  url: String,
  license: String,
}

// Bundled sources plus any from reference packs, the pack overriding a bundled id.
fn all_sources() -> Vec<SourceDef> {
  let mut out: Vec<SourceDef> = SOURCES
    .iter()
    .map(|s| SourceDef { id: s.id.into(), name: s.name.into(), url: s.url.into(), license: s.license.into() })
    .collect();
  for e in crate::packs::load_sources() {
    match out.iter_mut().find(|s| s.id == e.id) {
      Some(existing) => {
        existing.name = e.name;
        existing.url = e.url;
        existing.license = e.license;
      }
      None => out.push(SourceDef { id: e.id, name: e.name, url: e.url, license: e.license }),
    }
  }
  out
}

fn find(id: &str) -> Option<SourceDef> {
  all_sources().into_iter().find(|s| s.id == id)
}

fn count_md(dir: &PathBuf) -> usize {
  walkdir::WalkDir::new(dir)
    .into_iter()
    .filter_entry(|e| e.depth() == 0 || !e.file_name().to_string_lossy().starts_with('.'))
    .flatten()
    .filter(|e| e.file_type().is_file())
    .filter(|e| e.path().extension().is_some_and(|x| x == "md" || x == "markdown"))
    .count()
}

pub fn status() -> Vec<SourceStatus> {
  let root = reference_root();
  all_sources()
    .into_iter()
    .map(|s| {
      let dir = root.join(&s.id);
      let synced = dir.join(".git").is_dir();
      let files = if synced { count_md(&dir) } else { 0 };
      SourceStatus { id: s.id, name: s.name, url: s.url, license: s.license, synced, files }
    })
    .collect()
}

pub fn git_available() -> bool {
  Command::new("git").arg("--version").output().is_ok_and(|o| o.status.success())
}

fn run_git(dir: Option<&str>, args: &[&str]) -> Result<(), AppError> {
  let mut cmd = Command::new("git");
  cmd.arg("-c").arg("core.longpaths=true");
  if let Some(d) = dir {
    cmd.arg("-C").arg(d);
  }
  let out = cmd.args(args).output().map_err(|e| AppError::Other(e.to_string()))?;
  if out.status.success() {
    Ok(())
  } else {
    Err(AppError::Other(String::from_utf8_lossy(&out.stderr).trim().to_string()))
  }
}

const SPARSE: &[&str] = &["**/*.md", "**/*.markdown", "*.md"];

pub fn sync(id: &str) -> Result<usize, AppError> {
  let src = find(id).ok_or_else(|| AppError::NotFound(format!("unknown source: {id}")))?;
  if !git_available() {
    return Err(AppError::Invalid("git is required to sync reference sources".to_string()));
  }
  let root = reference_root();
  fs::create_dir_all(&root).map_err(|e| AppError::Other(e.to_string()))?;
  let dir = root.join(id);
  let d = dir.to_string_lossy().into_owned();

  if !dir.join(".git").is_dir() {
    if dir.exists() {
      fs::remove_dir_all(&dir).map_err(|e| AppError::Other(e.to_string()))?;
    }
    run_git(None, &["clone", "--depth", "1", "--filter=blob:none",  "--no-checkout", src.url.as_str(), &d])?;
  }

  run_git(Some(&d), &["config", "core.longpaths", "true"])?;
  let mut sparse = vec!["sparse-checkout", "set", "--no-cone"];
  sparse.extend_from_slice(SPARSE);
  run_git(Some(&d), &sparse)?;
  run_git(Some(&d), &["fetch", "--depth", "1", "origin", "HEAD"])?;
  run_git(Some(&d), &["reset", "--hard", "FETCH_HEAD"])?;
  Ok(count_md(&dir))
}

pub fn remove(id: &str) -> Result<(), AppError> {
  find(id).ok_or_else(|| AppError::NotFound(format!("unknown source: {id}")))?;
  let dir = reference_root().join(id);
  if dir.is_dir() {
    fs::remove_dir_all(&dir).map_err(|e| AppError::Other(e.to_string()))?;
  }
  Ok(())
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn sources_have_unique_ids_and_status() {
    let mut ids = std::collections::HashSet::new();
    for s in SOURCES {
      assert!(ids.insert(s.id));
      assert!(!s.url.is_empty() && !s.license.is_empty());
    }
    let st = status();
    for s in SOURCES {
      assert!(st.iter().any(|x| x.id == s.id));
    }
  }
}
