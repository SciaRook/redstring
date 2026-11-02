mod cases;
mod files;
mod settings;

use base64::Engine;
use cases::{CaseData, CaseMeta};
use serde_json::Value;
use settings::Settings;
use std::sync::Mutex;
use tauri::State;

struct AppState {
  settings: Mutex<Settings>,
}

fn cur(s: &State<AppState>) -> Settings {
  s.settings.lock().unwrap().clone()
}

#[tauri::command]
fn get_settings(state: State<AppState>) -> Settings {
  cur(&state)
}

#[tauri::command]
fn save_settings(state: State<AppState>, value: Settings) -> Result<(), String> {
  settings::save(&value)?;
  *state.settings.lock().unwrap() = value;
  Ok(())
}

#[tauri::command]
fn list_cases(state: State<AppState>) -> Vec<CaseMeta> {
  cases::list(&cur(&state).cases_path())
}

#[tauri::command]
fn create_case(
  state: State<AppState>,
  name: String,
  kind: String,
  description: String,
  targets: Vec<String>,
) -> Result<CaseMeta, String> {
  cases::create(&cur(&state).cases_path(), &name, &kind, &description, &targets)
}

#[tauri::command]
fn load_case(state: State<AppState>, name: String) -> Result<CaseData, String> {
  let s = cur(&state);
  cases::load(&s.vault(), &s.cases_path(), &name)
}

#[tauri::command]
fn add_note(state: State<AppState>, case: String, title: String, template: bool) -> Result<String, String> {
  let s = cur(&state);
  let p = cases::add_note(&s.cases_path(), &case, &title, template)?;
  Ok(settings::to_rel(&s.vault(), &p))
}

#[tauri::command]
fn read_note(state: State<AppState>, path: String) -> Result<String, String> {
  let p = cur(&state). resolve(&path)?;
  std::fs::read_to_string(p).map_err(|e| e.to_string())
}

#[tauri::command]
fn write_note(state: State<AppState>, path: String, content: String) -> Result<(), String> {
  let p = cur(&state).resolve(&path)?;
  files::write_atomic(&p, content.as_bytes())
}

#[tauri::command]
fn save_image(state: State<AppState>, case: String, data_url: String) -> Result<String, String> {
  let s = cur(&state);
  let dir = cases::case_dir(&s.cases_path(), &case)?;
  let (meta, b64) = data_url.split_once(',').ok_or("invalid data url")?;
  let ext = meta.split('/').nth(1).and_then(|m| m.split(';').next()).unwrap_or("png");
  let bytes = base64::engine::general_purpose::STANDARD.decode(b64).map_err(|e| e.to_string())?;
  files::save_image(&dir, &bytes, ext)
}

#[tauri::command]
fn read_canvas(state: State<AppState>, case: String) -> Result<Value, String> {
  let dir = cases::case_dir(&cur(&state).cases_path(), &case)?;
  Ok(cases::read_json(&dir, "canvas.json", serde_json::json!({"nodes": [], "edges": []})))
}

#[tauri::command]
fn write_canvas(state: State<AppState>, case: String, canvas: Value) -> Result<(), String> {
  let dir = cases::case_dir(&cur(&state).cases_path(), &case)?;
  cases::write_json(&dir, "canvas.json", &canvas)
}

#[tauri::command]
fn read_session(state: State<AppState>, case: String) -> Result<Value, String> {
  let dir = cases::case_dir(&cur(&state).cases_path(), &case)?;
  Ok(cases::read_json(&dir, ".session.json", Value::Null))
}

#[tauri::command]
fn write_session(state: State<AppState>, case: String, session: Value) -> Result<(), String> {
  let dir = cases::case_dir(&cur(&state).cases_path(), &case)?;
  cases::write_json(&dir, ".session.json", &session)
}

#[tauri::command]
fn save_case_meta(state: State<AppState>, meta: CaseMeta) -> Result<(), String> {
  let dir = cases::case_dir(&cur(&state).cases_path(), &meta.name)?;
  cases::write_meta(&dir, &meta)
}

const CASE_DOCS: &[&str] = &["creds.json", "findings.json", "objectives.json", "activity.json"];

fn case_doc_name(name: &str) -> Result<&'static str, String> {
  CASE_DOCS
    .iter()
    .find(|f| **f == name)
    .copied()
    .ok_or_else(|| format!("unknown case document: {name}"))
}

#[tauri::command]
fn read_case_doc(state: State<AppState>, case: String, name: String) -> Result<Value, String> {
  let file = case_doc_name(&name)?;
  let dir = cases::case_dir(&cur(&state).cases_path(), &case)?;
  Ok(cases::read_json(&dir, file, Value::Array(vec![])))
}

#[tauri::command]
fn write_case_doc(state: State<AppState>, case: String, name: String, value: Value) -> Result<(), String> {
  let file = case_doc_name(&name)?;
  let dir = cases::case_dir(&cur(&state).cases_path(), &case)?;
  cases::write_json(&dir, file, &value)
}

#[tauri::command]
fn name_index(state: State<AppState>) -> Value {
  let idx = files::build_name_index(&cur(&state).vault());
  serde_json::json!({"files": idx.files, "notes": idx.notes})
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  let settings = settings::load();
  tauri::Builder::default()
    .plugin(tauri_plugin_opener::init())
    .manage(AppState { settings: Mutex::new(settings) })
    .invoke_handler(tauri::generate_handler![
      get_settings, save_settings, list_cases, create_case, load_case, add_note,
      read_note, write_note, save_image, read_canvas, write_canvas, read_session,
      write_session, save_case_meta, read_case_doc, write_case_doc, name_index
    ])
    .run(tauri::generate_context!())
    .expect("error while running tauri application");
}
