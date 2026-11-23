use crate::error::AppError;
use crate::settings::{safe_join, to_rel};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::BTreeMap;
use std::fs;
use std::path::{Path, PathBuf};

pub const TARGET_TEMPLATE: &str = include_str!("../../templates/notes/target.md");
pub const SCRATCH_TEMPLATE: &str = include_str!("../../templates/notes/scratch.md");

#[derive(Serialize, Deserialize, Clone, Debug, Default, specta::Type)]
#[serde(default, rename_all = "camelCase")]
pub struct Engagement {
  pub client: String,
  pub scope: String,
  pub rules_of_engagement: String,
  pub start: String,
  pub end: String,
  pub profile_id: String,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default, specta::Type)]
#[serde(default, rename_all = "camelCase")]
pub struct CaseMeta {
  pub name: String,
  pub kind: String,
  pub created: String,
  pub description: String,
  pub engagement: Engagement,
  pub vars: BTreeMap<String, String>,
}

#[derive(Serialize, Clone, Debug, specta::Type)]
#[serde(rename_all = "camelCase")]
pub struct NoteEntry {
  pub name: String,
  pub path: String,
}

#[derive(Serialize, Clone, Debug, specta::Type)]
#[serde(rename_all = "camelCase")]
pub struct CaseData {
  pub meta: CaseMeta,
  pub dir: String,
  pub notes: Vec<NoteEntry>,
}

pub fn validate_name(name: &str) -> Result<(), AppError> {
  let bad = name.trim().is_empty()
    || name.starts_with('.')
    || name
      .chars()
      .any(|c| matches!(c, '/' | '\\' | ':' | '*' | '?' | '"' | '<' | '>' | '|'));
  if bad {
    Err(AppError::Invalid(format!("invalid name: {name}")))
  } else {
    Ok(())
  }
}

// A target is scope text (host, CIDR or URL), not a filename, so it is lenient.
// The derived note filename is sanitised by target_filename instead.
pub fn validate_target(target: &str) -> Result<(), AppError> {
  if target.trim().is_empty() || target.chars().any(char::is_control) {
    return Err(AppError::Invalid(format!("invalid target: {target}")));
  }
  Ok(())
}

// Map a scope target to a safe note filename stem: keep alphanumerics, dots and
// dashes, fold every other run into a single underscore, with no path separators.
fn target_filename(target: &str) -> String {
  let mut slug = String::new();
  let mut underscore = false;
  for c in target.trim().chars() {
    if c.is_ascii_alphanumeric() || c == '.' || c == '-' {
      slug.push(c);
      underscore = false;
    } else if !underscore {
      slug.push('_');
      underscore = true;
    }
  }
  let trimmed: String = slug.trim_matches(|c| c == '_' || c == '.').chars().take(64).collect();
  if trimmed.is_empty() { "target".into() } else { trimmed }
}

pub fn case_dir(cases_root: &Path, name: &str) -> Result<PathBuf, AppError> {
  validate_name(name)?;
  safe_join(cases_root, name)
}

pub fn list(cases_root: &Path) -> Vec<CaseMeta> {
  let Ok(rd) = fs::read_dir(cases_root) else {
    return vec![];
  };
  let mut out: Vec<CaseMeta> = rd
    .flatten()
    .filter(|e| e.path().join("case.json").is_file())
    .filter_map(|e| read_meta(&e.path()).ok())
    .collect();
  out.sort_by(|a, b| b.created.cmp(&a.created));
  out
}

fn read_meta(dir: &Path) -> Result<CaseMeta, AppError> {
  let s = fs::read_to_string(dir.join("case.json")).map_err(AppError::from)?;
  let mut meta: CaseMeta = serde_json::from_str(&s).map_err(AppError::from)?;
  if meta.name.is_empty() {
    meta.name = dir.file_name().unwrap_or_default().to_string_lossy().into();
  }
  Ok(meta)
}

pub fn write_meta(dir: &Path, meta: &CaseMeta) -> Result<(), AppError> {
  let json = serde_json::to_string_pretty(meta).map_err(AppError::from)?;
  fs::write(dir.join("case.json"), json).map_err(AppError::from)
}

pub fn render_template(tpl: &str, title: &str, case: &str, date: &str) -> String {
  tpl.replace("{{title}}", title)
     .replace("{{case}}", case)
     .replace("{{date}}", date)
}

pub fn create(
  cases_root: &Path,
  name: &str,
  kind: &str,
  description: &str,
  targets: &[String],
) -> Result<CaseMeta, AppError> {
  let dir = case_dir(cases_root, name)?;
  if dir.exists() {
    return Err(AppError::Invalid(format!("case already exists: {name}")));
  }
  for t in targets {
    validate_target(t)?;
  }
  fs::create_dir_all(dir.join("notes")).map_err(AppError::from)?;
  fs::create_dir_all(dir.join("images")).map_err(AppError::from)?;
  let now = chrono::Local::now();
  let date = now.format("%d/%m/%Y").to_string();
  let meta = CaseMeta {
    name: name.into(),
    kind: kind.into(),
    created: now.to_rfc3339(),
    description: description.into(),
    engagement: Engagement::default(),
    vars: BTreeMap::new(),
  };
  write_meta(&dir, &meta)?;
  fs::write(
    dir.join("notes").join("scratch.md"),
    render_template(SCRATCH_TEMPLATE, name, name, &date),
  )
  .map_err(AppError::from)?;
  for t in targets {
    fs::write(
      dir.join("notes").join(format!("{}.md", target_filename(t))),
    render_template(TARGET_TEMPLATE, t, name, &date),
    )
    .map_err(AppError::from)?;
  }
  fs::write(dir.join("canvas.json"), r#"{"nodes":[],"edges":[]}"#).map_err(AppError::from)?;
  Ok(meta)
}

pub fn restore_snapshot(
  cases_root: &Path,
  case: &str,
  snapshot_name: &str,
  new_case: Option<&str>,
) -> Result<String, AppError> {
  let src_dir = case_dir(cases_root, case)?;
  let snap_path = safe_join(&src_dir.join(crate::archive::SNAP_DIR), snapshot_name)?;
  if !snap_path.is_file() {
    return Err(AppError::NotFound(format!("snapshot not found: {snapshot_name}")));
  }
  match new_case {
    Some(name) => {
      let dest = case_dir(cases_root, name)?;
      if dest.exists() {
        return Err(AppError::Invalid(format!("case already exists: {name}")));
      }
      fs::create_dir_all(&dest).map_err(AppError::from)?;
      crate::archive::unzip_into(&snap_path, &dest)?;
      let mut meta = read_meta(&dest)?;
      meta.name = name.to_string();
      write_meta(&dest, &meta)?;
      Ok(name.to_string())
    }
    None => {
      crate::archive::restore_in_place(&src_dir, &snap_path)?;
      Ok(case.to_string())
    }
  }
}

pub fn delete(cases_root: &Path, name: &str) -> Result<(), AppError> {
  let dir = case_dir(cases_root, name)?;
  if !dir.is_dir() {
    return Err(AppError::NotFound(format!("case not found: {name}")));
  }
  fs::remove_dir_all(&dir).map_err(AppError::from)
}

pub fn delete_all(cases_root: &Path) -> Result<usize, AppError> {
  let names: Vec<String> = list(cases_root).into_iter().map(|m| m.name).collect();
  let mut count = 0;
  for name in &names {
    delete(cases_root, name)?;
    count += 1;
  }
  Ok(count)
}

pub fn load(base: &Path, cases_root: &Path, name: &str) -> Result<CaseData, AppError> {
  let dir = case_dir(cases_root, name)?;
  let meta = read_meta(&dir)?;
  Ok(CaseData {
    meta,
    dir: to_rel(base, &dir),
    notes: list_notes(base, &dir.join("notes")),
  })
}

pub fn list_notes(base: &Path, notes_dir: &Path) -> Vec<NoteEntry> {
  let mut notes: Vec<NoteEntry> = walkdir::WalkDir::new(notes_dir)
    .into_iter()
    .flatten()
    .filter(|e| e.file_type().is_file())
    .filter(|e| e.path().extension().is_some_and(|x| x == "md"))
    .map(|e| NoteEntry {
      name: to_rel(notes_dir, e.path()).trim_end_matches(".md").to_string(),
      path: to_rel(base, e.path()),
    })
    .collect();
  notes.sort_by_key(|a| a.name.to_lowercase());
  notes
}

pub fn add_note(cases_root: &Path, case: &str, title: &str, from_template: bool) -> Result<PathBuf, AppError> {
  validate_name(title)?;
  let dir = case_dir(cases_root, case)?;
  let path = dir.join("notes").join(format!("{title}.md"));
  if path.exists() {
    return Err(AppError::Invalid(format!("note already exists: {title}")));
  }
  let date = chrono::Local::now().format("%d/%m/%Y").to_string();
  let body = if from_template {
    render_template(TARGET_TEMPLATE, title, case, &date)
  } else {
    format!("# {title}\n\n")
  };
  fs::write(&path, body).map_err(AppError::from)?;
  Ok(path)
}

pub fn delete_note(resolved: &Path) -> Result<(), AppError> {
  if !resolved.extension().is_some_and(|x| x == "md") {
    return Err(AppError::Invalid("not a note".to_string()));
  }
  fs::remove_file(resolved).map_err(AppError::from)
}

pub fn rename_note(resolved: &Path, new_title: &str) -> Result<PathBuf, AppError> {
  validate_name(new_title)?;
  let parent = resolved
    .parent()
    .ok_or_else(|| AppError::Invalid("bad note path".to_string()))?;
  let dest = parent.join(format!("{new_title}.md"));
  if dest.exists() {
    return Err(AppError::Invalid(format!("note already exists: {new_title}")));
  }
  fs::rename(resolved, &dest).map_err(AppError::from)?;
  Ok(dest)
}

pub fn read_json(dir: &Path, file: &str, fallback: Value) -> Value {
  fs::read_to_string(dir.join(file))
    .ok()
    .and_then(|s| serde_json::from_str(&s).ok())
    .unwrap_or(fallback)
}

pub fn write_json(dir: &Path, file: &str, value: &Value) -> Result<(), AppError> {
  let json = serde_json::to_string_pretty(value).map_err(AppError::from)?;
  let tmp = dir.join(format!("{file}.tmp"));
  fs::write(&tmp, json).map_err(AppError::from)?;
  fs::rename(&tmp, dir.join(file)).map_err(AppError::from)
}

pub fn read_secret_json(dir: &Path, file: &str, fallback: Value, key: &[u8]) -> Result<Value, AppError> {
  let Ok(bytes) = fs::read(dir.join(file)) else {
    return Ok(fallback);
  };
  let plain = if crate::crypto::is_encrypted(&bytes) {
    crate::crypto::decrypt(key, &bytes)?
  } else {
    bytes
  };
  serde_json::from_slice(&plain).map_err(AppError::from)
}

pub fn write_secret_json(dir: &Path, file: &str, value: &Value, key: &[u8]) -> Result<(), AppError> {
  let plain = serde_json::to_vec(value).map_err(AppError::from)?;
  let enc = crate::crypto::encrypt(key, &plain)?;
  let tmp = dir.join(format!("{file}.tmp"));
  fs::write(&tmp, &enc).map_err(AppError::from)?;
  fs::rename(&tmp, dir.join(file)).map_err(AppError::from)
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn create_and_load_roundtrip() {
    let tmp = tempfile::tempdir().unwrap();
    let vault = tmp.path();
    let cases = vault.join("Cases");
    create(&cases, "Test-Ch19", "lab", "", &["CONFLUENCE01".into()]).unwrap();
    let data = load(vault, &cases, "Test-Ch19").unwrap();
    assert_eq!(data.meta.kind, "lab");
    assert_eq!(data.dir, "Cases/Test-Ch19");
    let names: Vec<_> = data.notes.iter().map(|n| n.name.as_str()).collect();
    assert_eq!(names, vec!["CONFLUENCE01", "scratch"]);
    assert!(create(&cases, "Test-Ch19", "lab", "", &[]).is_err());
    assert!(create(&cases, "../x", "lab", "", &[]).is_err());

    let dir = case_dir(&cases, "Test-Ch19").unwrap();
    write_json(&dir, ".session.json", &serde_json::json!({"activeTab": "canvas"})).unwrap();
    let s = read_json(&dir, ".session.json", Value::Null);
    assert_eq!(s["activeTab"], "canvas");
    assert_eq!(list(&cases).len(), 1);
  }

  #[test]
  fn create_accepts_cidr_and_url_targets() {
    let tmp = tempfile::tempdir().unwrap();
    let cases = tmp.path().join("Cases");
    create(&cases, "Scope", "lab", "", &["10.0.0.0/24".into(), "https://app.test/login".into()]).unwrap();
    let data = load(tmp.path(), &cases, "Scope").unwrap();
    let names: Vec<_> = data.notes.iter().map(|n| n.name.as_str()).collect();
    assert_eq!(data.notes.len(), 3); // two targets plus scratch
    assert!(names.iter().all(|n| !n.contains('/') && !n.contains('\\')));
    assert!(names.contains(&"10.0.0.0_24"));
    // a control character in a target is still rejected
    assert!(create(&cases, "Bad", "lab", "", &["ok\u{0007}bad".into()]).is_err());
  }

  #[test]
  fn target_filename_is_path_safe() {
    assert_eq!(target_filename("10.0.0.0/24"), "10.0.0.0_24");
    assert_eq!(target_filename("https://app.test/a?b=c"), "https_app.test_a_b_c");
    assert_eq!(target_filename("../../etc/passwd"), "etc_passwd");
    assert_eq!(target_filename("///"), "target");
  }

  #[test]
  fn delete_removes_case() {
    let tmp = tempfile::tempdir().unwrap();
    let cases = tmp.path().join("Cases");
    create(&cases, "Gone", "lab", "", &[]).unwrap();
    assert_eq!(list(&cases).len(), 1);
    delete(&cases, "Gone").unwrap();
    assert_eq!(list(&cases).len(), 0);
    assert!(delete(&cases, "Gone").is_err());
    assert!(delete(&cases, "../x").is_err());
  }

  #[test]
  fn delete_all_removes_every_case() {
    let tmp = tempfile::tempdir().unwrap();
    let cases = tmp.path().join("Cases");
    create(&cases, "A", "lab", "", &[]).unwrap();
    create(&cases, "B", "htb", "", &[]).unwrap();
    assert_eq!(list(&cases).len(), 2);
    assert_eq!(delete_all(&cases).unwrap(), 2);
    assert_eq!(list(&cases).len(), 0);
    assert_eq!(delete_all(&cases).unwrap(), 0);
  }

  #[test]
  fn create_seeds_valid_canvas() {
    let tmp = tempfile::tempdir().unwrap();
    let cases = tmp.path().join("Cases");
    create(&cases, "Fresh", "lab", "", &[]).unwrap();
    let raw = fs::read_to_string(cases.join("Fresh").join("canvas.json")).unwrap();
    let v: serde_json::Value = serde_json::from_str(&raw).unwrap();
    assert!(v["nodes"].as_array().unwrap().is_empty());
    assert!(v["edges"].as_array().unwrap().is_empty());
  }
}
