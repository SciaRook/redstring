// This handles full-text search over the index, as well as the bundled rule and finding catalogs
use crate::error::AppError;
use crate::index::Hit;
use crate::rules::{self, RuleSet};
use crate::{cur, files, findings, AppState};
use tauri::State;

#[tauri::command]
#[specta::specta]
pub(crate) fn name_index(state: State<AppState>) -> Result<files::NameIndex, AppError> {
  Ok(files::build_name_index(&cur(&state).vault()))
}

#[tauri::command]
#[specta::specta]
pub(crate) fn search(state: State<AppState>, query: String, filter: String, limit: Option<usize>) -> Result<Vec<Hit>, AppError> {
  state.index.lock()?.search(&query, &filter, limit.unwrap_or(60))
}

#[tauri::command]
#[specta::specta]
pub(crate) fn load_rules(state: State<AppState>) -> Result<RuleSet, AppError> {
  Ok(rules::load(&cur(&state).user_rules_path()))
}

#[tauri::command]
#[specta::specta]
pub(crate) fn service_map() -> Result<Vec<rules::ServiceEntry>, AppError> {
  Ok(rules::load_service_map())
}

#[tauri::command]
#[specta::specta]
pub(crate) fn load_finding_library(state: State<AppState>) -> Result<findings::Library, AppError> {
  Ok(findings::load(&cur(&state).user_findings_path()))
}
