use crate::error::AppError;
use serde::Serialize;
use std::fs::{self, File};
use std::io::{Read, Write};
use std::path::Path;
use zip::write::SimpleFileOptions;

const SNAP_DIR: &str = ".snapshots";

#[derive(Serialize, Clone, Debug, specta::Type)]
#[serde(rename_all = "camelCase")]
pub struct Snapshot {
  pub name: String,
  pub path: String,
  pub size: u64,
  pub modified: i64,
}

fn skip(name: &str) -> bool {
  name == SNAP_DIR || name.ends_with(".rs-tmp") || name.ends_with(".tmp")
}

pub fn zip_dir(src: &Path, dest: &Path) -> Result<(), AppError> {
  if let Some(parent) = dest.parent() {
    fs::create_dir_all(parent).map_err(|e| AppError::Other(e.to_string()))?;
  }
  let file = File::create(dest).map_err(|e| AppError::Other(e.to_string()))?;
  let mut zip = zip::ZipWriter::new(file);
  let opts = SimpleFileOptions::default().compression_method(zip::CompressionMethod::Deflated);
  let mut buf = vec![];
  for entry in walkdir::WalkDir::new(src)
    .into_iter()
    .filter_entry(|e| !skip(&e.file_name().to_string_lossy()))
    .flatten()
  {
    let path = entry.path();
    let rel = path.strip_prefix(src).map_err(|e| AppError::Other(e.to_string()))?;
    if rel.as_os_str().is_empty() {
      continue;
    }
    let name = rel.to_string_lossy().replace('\\', "/");
    if entry.file_type().is_dir() {
      zip.add_directory(format!("{name}/"), opts).map_err(|e| AppError::Other(e.to_string()))?;
    } else if entry.file_type().is_file() {
      zip.start_file(name, opts).map_err(|e| AppError::Other(e.to_string()))?;
      buf.clear();
      File::open(path).and_then(|mut f| f.read_to_end(&mut buf)).map_err(|e| AppError::Other(e.to_string()))?;
      zip.write_all(&buf).map_err(|e| AppError::Other(e.to_string()))?;
    }
  }
  zip.finish().map_err(|e| AppError::Other(e.to_string()))?;
  Ok(())
}

pub fn snapshot(case_dir: &Path) -> Result<Snapshot, AppError> {
  let stamp = chrono::Local::now().format("%Y%m%d-%H%M%S").to_string();
  let name = format!("{stamp}.zip");
  let dest = case_dir.join(SNAP_DIR).join(&name);
  zip_dir(case_dir, &dest)?;
  let meta = fs::metadata(&dest).map_err(|e| AppError::Other(e.to_string()))?;
  Ok(Snapshot {
    name,
    path: dest.to_string_lossy().into_owned(),
    size: meta.len(),
    modified: chrono::Local::now().timestamp(),
  })
}

pub fn list(case_dir: &Path) -> Vec<Snapshot> {
  let dir = case_dir.join(SNAP_DIR);
  let Ok(rd) = fs::read_dir(&dir) else {
    return vec![];
  };
  let mut out: Vec<Snapshot> = rd
    .flatten()
    .filter(|e| e.path().extension().is_some_and(|x| x == "zip"))
    .filter_map(|e| {
      let meta = e.metadata().ok()?;
      let modified = meta
        .modified()
        .ok()
        .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
        .map_or(0, |d| i64::try_from(d.as_secs()).unwrap_or(0));
      Some(Snapshot {
        name: e.file_name().to_string_lossy().into_owned(),
        path: e.path().to_string_lossy().into_owned(),
        size: meta.len(),
        modified,
      })
    })
    .collect();
  out.sort_by(|a, b| b.name.cmp(&a.name));
  out
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn snapshot_roundtrip() {
    let tmp = tempfile::tempdir().unwrap();
    let case = tmp.path().join("case");
    fs::create_dir_all(case.join("notes")).unwrap();
    fs::write(case.join("case.json"), "{}").unwrap();
    fs::write(case.join("notes/a.md"), "# a").unwrap();

    let snap = snapshot(&case).unwrap();
    assert!(snap.name.ends_with(".zip"));
    assert!(Path::new(&snap.path).is_file());
    assert_eq!(list(&case).len(), 1);

    let f = File::open(&snap.path).unwrap();
    let mut zip = zip::ZipArchive::new(f).unwrap();
    let mut names: Vec<String> = vec![];
    for i in 0..zip.len() {
      let f = zip.by_index(i).unwrap();
      names.push(f.name().unwrap_or_default().to_string());
    }
    assert!(names.iter().any(|n| n == "case.json"));
    assert!(names.iter().any(|n| n == "notes/a.md"));
    assert!(!names.iter().any(|n| n.contains(".snapshots")));
  }
}
