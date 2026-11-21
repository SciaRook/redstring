use crate::error::AppError;
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Component, Path, PathBuf};

#[derive(Serialize, Deserialize, Clone, Debug, specta::Type)]
#[serde(default, rename_all = "camelCase")]
pub struct Settings {
  pub vault_root: String,
  pub cases_dir: String,
  pub data_dir: String,
  pub attachments_dir: String,
  pub index_roots: Vec<String>,
  pub user_rules_dir: String,
  pub user_findings_dir: String,
  pub lhost: String,
  pub lport: String,
  pub pandoc_path: String,
  pub oscp_id: String,
  pub author: String,
  pub last_case: String,
}

impl Default for Settings {
  fn default() -> Self {
    let data = config_dir().join("Cases");
    Self {
      vault_root: String::new(),
      cases_dir: "Cases".into(),
      data_dir: data.to_string_lossy().into_owned(),
      attachments_dir: "Images".into(),
      index_roots: vec![],
      user_rules_dir: "RedString/rules".into(),
      user_findings_dir: "RedString/findings".into(),
      lhost: "192.168.45.1".into(),
      lport: "4444".into(),
      pandoc_path: "pandoc".into(),
      oscp_id: "OS-XXXXX".into(),
      author: String::new(),
      last_case: String::new(),
    }
  }
}

pub fn config_dir() -> PathBuf {
  dirs::config_dir().unwrap_or_default().join("RedString")
}

pub fn plugins_dir() -> PathBuf {
  config_dir().join("plugins")
}

fn settings_file() -> PathBuf {
  config_dir().join("settings.json")
}

pub fn load() -> Settings {
  fs::read_to_string(settings_file())
    .ok()
    .and_then(|s| serde_json::from_str(&s).ok())
    .unwrap_or_default()
}

pub fn save(s: &Settings) -> Result<(), AppError> {
  fs::create_dir_all(config_dir()).map_err(AppError::from)?;
  let json = serde_json::to_string_pretty(s).map_err(AppError::from)?;
  fs::write(settings_file(), json).map_err(AppError::from)
}

impl Settings {
  pub fn vault(&self) -> PathBuf {
    PathBuf::from(&self.vault_root)
  }

  pub fn data_root(&self) -> PathBuf {
    if self.data_dir.trim().is_empty() {
      self.vault().join(&self.cases_dir)
    } else {
      PathBuf::from(&self.data_dir)
    }
  }

  pub fn storage_base(&self) -> PathBuf {
    if self.data_dir.trim().is_empty() {
      self.vault()
    } else {
      self.data_root()
    }
  }

  pub fn cases_path(&self) -> PathBuf {
    self.data_root()
  }

  pub fn resolve(&self, rel: &str) -> Result<PathBuf, AppError> {
    let p = safe_join(&self.storage_base(), rel)?;
    if p.exists() {
      return Ok(p);
    }
    // Vault notes are indexed relative to the vault, so fall back to it for reads.
    if !self.vault_root.trim().is_empty()
      && let Ok(vp) = safe_join(&self.vault(), rel)
      && vp.exists()
    {
      return Ok(vp);
    }
    Ok(p)
  }

  #[allow(dead_code)]
  pub fn attachments_path(&self) -> PathBuf {
    self.vault().join(&self.attachments_dir)
  }

  pub fn user_rules_path(&self) -> PathBuf {
    self.vault().join(&self.user_rules_dir)
  }

  pub fn user_findings_path(&self) -> PathBuf {
    self.vault().join(&self.user_findings_dir)
  }
}

pub fn safe_join(base: &Path, rel: &str) -> Result<PathBuf, AppError> {
  let rel_path = Path::new(rel);
  for c in rel_path.components() {
    match c {
      Component::Normal(_) | Component::CurDir => {}
      _ => return Err(AppError::Invalid(format!("path escapes base directory: {rel}"))),
    }
  }
  Ok(base.join(rel_path))
}

pub fn to_rel(base: &Path, full: &Path) -> String {
  full.strip_prefix(base)
    .unwrap_or(full)
    .to_string_lossy()
    .replace('\\', "/")
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn safe_join_rejects_escape() {
    let base = Path::new("vault");
    assert!(safe_join(base, "notes/a.md").is_ok());
    assert!(safe_join(base, "../secret").is_err());
    assert!(safe_join(base, "a/../../b").is_err());
    assert!(safe_join(base, "/etc/passwd").is_err());
    assert!(safe_join(base, "C:/Windows/win.ini").is_err());
  }

  #[test]
  fn data_root_defaults_to_vault_then_overrides() {
    let mut s = Settings { vault_root: "V".into(), cases_dir: "Cases".into(), data_dir: String::new(), ..Default::default() };
    assert_eq!(s.cases_path(), PathBuf::from("V").join("Cases"));
    assert_eq!(s.storage_base(), PathBuf::from("V"));

    s.data_dir = "D/root".into();
    assert_eq!(s.cases_path(), PathBuf::from("D/root"));
    assert_eq!(s.storage_base(), PathBuf::from("D/root"));
  }

  #[test]
  fn default_has_no_personal_path() {
    let s = Settings::default();
    assert!(s.vault_root.is_empty());
    assert!(!s.data_dir.trim().is_empty());
    assert_eq!(s.cases_path(), PathBuf::from(&s.data_dir));
  }

  #[test]
  fn ignores_legacy_email_field() {
    let json = r#"{"vaultRoot":"V","email":"a@b.c"}"#;
    let s: Settings = serde_json::from_str(json).unwrap();
    assert_eq!(s.vault_root, "V");
  }
}
