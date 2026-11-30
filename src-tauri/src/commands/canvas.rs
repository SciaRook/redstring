// This handles the canvas document, the per-case UI session, and pasted images
use crate::doc_storage::{self, Storage};
use crate::error::AppError;
use crate::{cases, cur, files, AppState};
use base64::Engine;
use serde_json::Value;
use tauri::State;

const CANVAS_FILE: &str = "canvas.json";
const SESSION_FILE: &str = ".session.json";

#[tauri::command]
#[specta::specta]
pub(crate) fn save_image(state: State<AppState>, case_name: String, data_url: String) -> Result<String, AppError> {
  let s = cur(&state);
  let dir = cases::case_dir(&s.cases_path(), &case_name)?;
  let (meta, b64) = data_url.split_once(',').ok_or_else(|| AppError::Invalid("invalid data url".to_string()))?;
  let ext = meta.split('/').nth(1).and_then(|m| m.split(';').next()).unwrap_or("png");
  let bytes = base64::engine::general_purpose::STANDARD.decode(b64).map_err(|e| AppError::Invalid(e.to_string()))?;
  files::save_image(&dir, &bytes, ext)
}

// React Flow owns most of the canvas' shape, so it stays as untyped JSON.
// It is encrypted because node details can include secrets.
#[tauri::command]
#[specta::specta]
pub(crate) fn read_canvas(state: State<AppState>, case_name: String) -> Result<Value, AppError> {
  let dir = cases::case_dir(&cur(&state).cases_path(), &case_name)?;
  doc_storage::read_doc(&dir, CANVAS_FILE)
}

#[tauri::command]
#[specta::specta]
pub(crate) fn write_canvas(state: State<AppState>, case_name: String, canvas: Value) -> Result<(), AppError> {
  let dir = cases::case_dir(&cur(&state).cases_path(), &case_name)?;
  doc_storage::write_doc(&dir, CANVAS_FILE, &canvas, Storage::Encrypted)
}

#[tauri::command]
#[specta::specta]
pub(crate) fn read_session(state: State<AppState>, case_name: String) -> Result<Value, AppError> {
  let dir = cases::case_dir(&cur(&state).cases_path(), &case_name)?;
  doc_storage::read_doc(&dir, SESSION_FILE)
}

#[tauri::command]
#[specta::specta]
pub(crate) fn write_session(state: State<AppState>, case_name: String, session: Value) -> Result<(), AppError> {
  let dir = cases::case_dir(&cur(&state).cases_path(), &case_name)?;
  doc_storage::write_doc(&dir, SESSION_FILE, &session, Storage::Plain)
}
