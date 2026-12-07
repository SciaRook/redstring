// This is the core workspace CRUD
//
// It handles settings, cases and notes
use crate::cases::{self, CaseData, CaseMeta};
use crate::error::AppError;
use crate::settings::{self, Settings};
use crate::{cur, export, files, AppState};
use serde::Serialize;
use tauri::{Manager, State};

#[derive(Serialize, specta::Type)]
#[serde(rename_all = "camelCase")]
pub(crate) struct EnvInfo {
  pandoc: bool,
  vault_exists: bool,
  cases_exists: bool,
}

#[tauri::command]
#[specta::specta]
pub(crate) fn get_settings(state: State<AppState>) -> Result<Settings, AppError> {
  Ok(cur(&state))
}

#[tauri::command]
#[specta::specta]
pub(crate) fn save_settings(app: tauri::AppHandle, state: State<AppState>, value: Settings) -> Result<(), AppError> {
  settings::save(&value)?;
  let base = value.storage_base();
  if !base.as_os_str().is_empty() {
    let _ = app.asset_protocol_scope().allow_directory(&base, true);
  }
  let vault = value.vault();
  if !vault.as_os_str().is_empty() && vault != base {
    let _ = app.asset_protocol_scope().allow_directory(&vault, true);
  }
  *state.settings.lock()? = value;
  Ok(())
}

#[tauri::command]
#[specta::specta]
pub(crate) fn environment(state: State<AppState>) -> Result<EnvInfo, AppError> {
  let s = cur(&state);
  Ok(EnvInfo {
    pandoc: export::pandoc_available(&s.pandoc_path),
    vault_exists: s.vault().is_dir(),
    cases_exists: s.cases_path().is_dir(),
  })
}

#[tauri::command]
#[specta::specta]
pub(crate) fn list_cases(state: State<AppState>) -> Result<Vec<CaseMeta>, AppError> {
  Ok(cases::list(&cur(&state).cases_path()))
}

#[tauri::command]
#[specta::specta]
pub(crate) fn create_case(
  state: State<AppState>,
  name: String,
  kind: String,
  description: String,
  targets: Vec<String>,
) -> Result<CaseMeta, AppError> {
  cases::create(&cur(&state).cases_path(), &name, &kind, &description, &targets)
}

#[tauri::command]
#[specta::specta]
pub(crate) fn load_case(state: State<AppState>, name: String) -> Result<CaseData, AppError> {
  let s = cur(&state);
  cases::load(&s.storage_base(), &s.cases_path(), &name)
}

#[tauri::command]
#[specta::specta]
pub(crate) fn delete_case(state: State<AppState>, name: String) -> Result<(), AppError> {
  cases::delete(&cur(&state).cases_path(), &name)
}

#[tauri::command]
#[specta::specta]
pub(crate) fn delete_all_cases(state: State<AppState>) -> Result<usize, AppError> {
  cases::delete_all(&cur(&state).cases_path())
}

#[tauri::command]
#[specta::specta]
pub(crate) fn save_case_meta(state: State<AppState>, meta: CaseMeta) -> Result<(), AppError> {
  let dir = cases::case_dir(&cur(&state).cases_path(), &meta.name)?;
  cases::write_meta(&dir, &meta)
}

#[tauri::command]
#[specta::specta]
pub(crate) fn add_note(state: State<AppState>, case_name: String, title: String, template: bool) -> Result<String, AppError> {
  let s = cur(&state);
  let p = cases::add_note(&s.cases_path(), &case_name, &title, template)?;
  Ok(settings::to_rel(&s.storage_base(), &p))
}

#[tauri::command]
#[specta::specta]
pub(crate) fn delete_note(state: State<AppState>, path: String) -> Result<(), AppError> {
  let p = cur(&state).resolve(&path)?;
  cases::delete_note(&p)
}

#[tauri::command]
#[specta::specta]
pub(crate) fn rename_note(state: State<AppState>, path: String, title: String) -> Result<String, AppError> {
  let s = cur(&state);
  let p = s.resolve(&path)?;
  let dest = cases::rename_note(&p, &title)?;
  Ok(settings::to_rel(&s.storage_base(), &dest))
}

#[tauri::command]
#[specta::specta]
pub(crate) fn read_note(state: State<AppState>, path: String) -> Result<String, AppError> {
  let p = cur(&state).resolve(&path)?;
  std::fs::read_to_string(p).map_err(AppError::from)
}

#[tauri::command]
#[specta::specta]
pub(crate) fn write_note(state: State<AppState>, path: String, content: String) -> Result<(), AppError> {
  let p = cur(&state).resolve(&path)?;
  files::write_atomic(&p, content.as_bytes())
}
