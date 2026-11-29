use serde::Serialize;
use thiserror::Error;

// Errors returned across the Tauri command boundary, serialized as { kind, message }
// Deriving the shape keeps the generated TypeScript type identical to what the frontend receives
#[derive(Debug, Error, Serialize, specta::Type)]
#[serde(tag = "kind", content = "message")]
pub enum AppError {
  #[error("{0}")]
  Io(String),
  #[error("{0}")]
  NotFound(String),
  #[error("{0}")]
  Invalid(String),
  #[error("{0}")]
  Serialization(String),
  #[error("{0}")]
  Database(String),
  #[error("{0}")]
  Lock(String),
  #[error("{0}")]
  Crypto(String),
  #[error("{0}")]
  External(String),
}

impl From<std::io::Error> for AppError {
  fn from(e: std::io::Error) -> Self {
    AppError::Io(e.to_string())
  }
}

impl From<serde_json::Error> for AppError {
  fn from(e: serde_json::Error) -> Self {
    AppError::Serialization(e.to_string())
  }
}

impl From<serde_yaml::Error> for AppError {
  fn from(e: serde_yaml::Error) -> Self {
    AppError::Serialization(e.to_string())
  }
}

impl From<rusqlite::Error> for AppError {
  fn from(e: rusqlite::Error) -> Self {
    AppError::Database(e.to_string())
  }
}

impl From<zip::result::ZipError> for AppError {
  fn from(e: zip::result::ZipError) -> Self {
    AppError::Io(e.to_string())
  }
}

// A JoinHandle from async_runtime::spawn_blocking resolves to tauri::Result<T>
// An error here means the background task panicked or was cancelled
impl From<tauri::Error> for AppError {
  fn from(e: tauri::Error) -> Self {
    AppError::Io(e.to_string())
  }
}

impl<T> From<std::sync::PoisonError<T>> for AppError {
  fn from(_: std::sync::PoisonError<T>) -> Self {
    AppError::Lock("a lock was poisoned".to_string())
  }
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn serializes_as_kind_and_message() {
    let error = AppError::Invalid("bad name".to_string());
    assert_eq!(serde_json::to_value(&error).unwrap(), serde_json::json!({ "kind": "Invalid", "message": "bad name" }));
  }
}
