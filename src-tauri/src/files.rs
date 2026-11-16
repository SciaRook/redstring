use crate::error::AppError;
use crate::settings::to_rel;
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};

pub fn skip_dir(name: &str) -> bool {
  name.starts_with('.') || name == "node_modules"
}

#[derive(Default, serde::Serialize, specta::Type)]
pub struct NameIndex {
  pub files: HashMap<String, String>,
  pub notes: HashMap<String, String>,
}

pub fn build_name_index(vault: &Path) -> NameIndex {
  let mut idx = NameIndex::default();
  let walker = walkdir::WalkDir::new(vault)
    .into_iter()
    .filter_entry(|e| e.depth() == 0 || !skip_dir(&e.file_name().to_string_lossy()));
  for e in walker.flatten().filter(|e| e.file_type().is_file()) {
    let rel = to_rel(vault, e.path());
    let name = e.file_name().to_string_lossy().to_lowercase();
    if let Some(stem) = name.strip_suffix(".md") {
      idx.notes.entry(stem.to_string()).or_insert_with(|| rel.clone());
      idx.notes.entry(rel.to_lowercase().trim_end_matches(".md").to_string()).or_insert(rel.clone());
    }
    idx.files.entry(name).or_insert(rel);
  }
  idx
}

pub fn resolve_attachment(idx: &NameIndex, case_dir: Option<&Path>, vault: &Path, name: &str) -> Option<PathBuf> {
  let name = name.split('|').next().unwrap_or(name).trim();
  if let Some(dir) = case_dir {
    let p = dir.join("images").join(name);
    if p.is_file() {
      return Some(p);
    }
  }
  let direct = vault.join(name);
  if !name.contains("..") && direct.is_file() {
    return Some(direct);
  }
  let base = Path::new(name).file_name()?.to_string_lossy().to_lowercase();
  idx.files.get(&base).map(|rel| vault.join(rel))
}

pub fn resolve_note(idx: &NameIndex, target: &str) -> Option<String> {
  let t = target.split(['#', '|']).next().unwrap_or(target).trim().to_lowercase();
  let t = t.trim_end_matches(".md");
  idx.notes.get(t).cloned()
}

pub fn unique_image_name(dir: &Path, ext: &str) -> PathBuf {
  let stamp = chrono::Local::now().format("%Y%m%d%H%M%S").to_string();
  let mut p = dir.join(format!("Pasted image {stamp}.{ext}"));
  let mut n = 1;
  while p.exists() {
    p = dir.join(format!("Pasted image {stamp}--{n}.{ext}"));
    n += 1;
  }
  p
}

pub fn save_image(case_dir: &Path, bytes: &[u8], ext: &str) -> Result<String, AppError> {
  let ext = match ext.to_lowercase().as_str() {
    "jpeg" | "jpg" => "jpg",
    "gif" => "gif",
    "webp" => "webp",
    _ => "png",
  };
  let dir = case_dir.join("images");
  fs::create_dir_all(&dir).map_err(AppError::from)?;
  let path = unique_image_name(&dir, ext);
  fs::write(&path, bytes).map_err(AppError::from)?;
  Ok(path.file_name().unwrap_or_default().to_string_lossy().into_owned())
}

pub fn write_atomic(path: &Path, content: &[u8]) -> Result<(), AppError> {
  if let Some(parent) = path.parent() {
    fs::create_dir_all(parent).map_err(AppError::from)?;
  }
  let tmp = path.with_extension("rs-tmp");
  fs::write(&tmp, content).map_err(AppError::from)?;
  fs::rename(&tmp, path).map_err(AppError::from)
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn resolves_wikilinks_and_attachments() {
    let tmp = tempfile::tempdir().unwrap();
    let v = tmp.path();
    fs::create_dir_all(v.join("Images")).unwrap();
    fs::create_dir_all(v.join("OffSec Pen-200")).unwrap();
    fs::create_dir_all(v.join(".obsidian")).unwrap();
    fs::write(v.join("Images/Pasted image 1.png"), b"x").unwrap();
    fs::write(v.join("OffSec Pen-200/14. Fixing Exploits.md"), "# a").unwrap();
    fs::write(v.join(".obsidian/hidden.md"), "# h").unwrap();
    let idx = build_name_index(v);
    assert_eq!(
      resolve_note(&idx, "14. Fixing Exploits#Cross-Compiling|alias").as_deref(),
      Some("OffSec Pen-200/14. Fixing Exploits.md")
    );
    assert!(resolve_note(&idx, "hidden").is_none());
    let img = resolve_attachment(&idx, None, v, "Pasted image 1.png|300").unwrap();
    assert!(img.ends_with("Images/Pasted image 1.png"));
  }
}