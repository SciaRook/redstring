// Reads and writes the JSON documents inside a case folder
use crate::error::AppError;
use crate::{crypto, files};
use serde::Serialize;
use serde::de::DeserializeOwned;
use std::fs;
use std::path::Path;

// Credentials and the canvas hold secrets, which must be encrypted at rest
#[derive(Clone, Copy)]
pub enum Storage {
  Plain,
  Encrypted,
}

// A missing file is an empty document
// A file that doesn't parse is an error. Mark it as such so autosaves can never replace it with an empty one
pub fn read_doc<T: DeserializeOwned + Default>(dir: &Path, file: &str) -> Result<T, AppError> {
  let bytes = match fs::read(dir.join(file)) {
    Ok(bytes) => bytes,
    Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(T::default()),
    Err(e) => return Err(e.into()),
  };
  // Plain files are still read, like the empty canvas a new case starts with
  let plain = if crypto::is_encrypted(&bytes) {
    crypto::decrypt(&crypto::key()?, &bytes)?
  } else {
    bytes
  };
  serde_json::from_slice(&plain)
    .map_err(|e| AppError::Invalid(format!("{file} is damaged and was left untouched: {e}")))
}

pub fn write_doc<T: Serialize>(dir: &Path, file: &str, value: &T, storage: Storage) -> Result<(), AppError> {
  let json = serde_json::to_vec_pretty(value)?;
  let content = match storage {
    Storage::Plain => json,
    Storage::Encrypted => crypto::encrypt(&crypto::key()?, &json)?,
  };
  files::write_atomic(&dir.join(file), &content)
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn a_missing_doc_reads_as_empty() {
    let tmp = tempfile::tempdir().unwrap();
    let doc: Vec<crate::case_docs::Objective> = read_doc(tmp.path(), "objectives.json").unwrap();
    assert!(doc.is_empty());
  }

  #[test]
  fn a_damaged_doc_is_an_error_and_stays_on_disk() {
    let tmp = tempfile::tempdir().unwrap();
    fs::write(tmp.path().join("findings.json"), "[{\"id\": ").unwrap();
    let read = read_doc::<Vec<crate::case_docs::Finding>>(tmp.path(), "findings.json");
    assert!(matches!(read, Err(AppError::Invalid(_))));
    assert_eq!(fs::read_to_string(tmp.path().join("findings.json")).unwrap(), "[{\"id\": ");
  }
}
