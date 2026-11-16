use serde::ser::{Serialize, SerializeStruct, Serializer};
use thiserror::Error;

// Errors returned across the Tauri command boundary. Serialized as
// { kind, message } so the frontend can discriminate on kind and still
// show a readable message for every variant.
#[derive(Debug, Error)]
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
  #[error("a lock was poisoned")]
  Lock,
  #[error("{0}")]
  Other(String),
}

impl AppError {
  fn kind(&self) -> &'static str {
    match self {
      AppError::Io(_) => "Io",
      AppError::NotFound(_) => "NotFound",
      AppError::Invalid(_) => "Invalid",
      AppError::Serialization(_) => "Serialization",
      AppError::Database(_) => "Database",
      AppError::Lock => "Lock",
      AppError::Other(_) => "Other",
    }
  }
}

impl Serialize for AppError {
  fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
    let mut state = serializer.serialize_struct("AppError", 2)?;
    state.serialize_field("kind", self.kind())?;
    state.serialize_field("message", &self.to_string())?;
    state.end()
  }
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

impl<T> From<std::sync::PoisonError<T>> for AppError {
  fn from(_: std::sync::PoisonError<T>) -> Self {
    AppError::Lock
  }
}

// Migration bridges: modules that still return String errors propagate
// through ? into an AppError. Removed once every module returns AppError.
impl From<String> for AppError {
  fn from(s: String) -> Self {
    AppError::Other(s)
  }
}

impl From<&str> for AppError {
  fn from(s: &str) -> Self {
    AppError::Other(s.to_string())
  }
}
