mod archive;
mod cases;
mod crypto;
mod error;
mod export;
mod files;
mod findings;
mod index;
mod packs;
mod refs;
mod rules;
mod scan;
mod settings;

use base64::Engine;
use cases::{CaseData, CaseMeta};
use error::AppError;
use index::{Hit, Index, SyncStats};
use rules::RuleSet;
use serde::Serialize;
use serde_json::Value;
use settings::Settings;
use std::path::PathBuf;
use std::sync::Mutex;
use tauri::{Emitter, Manager, State};

struct AppState {
  settings: Mutex<Settings>,
  index: Mutex<Index>,
}

#[derive(Serialize, specta::Type)]
#[serde(rename_all = "camelCase")]
struct EnvInfo {
  pandoc: bool,
  vault_exists: bool,
  cases_exists: bool,
}

#[derive(Serialize, specta::Type)]
#[serde(rename_all = "camelCase")]
struct ReportPaths {
  markdown: String,
  pdf: Option<String>,
  html: Option<String>,
  docx: Option<String>,
}

#[derive(Serialize, specta::Type)]
#[serde(rename_all = "camelCase")]
struct CodeBlock {
  heading: String,
  code: String,
  line: i64,
}

fn index_db_path() -> PathBuf {
  settings::config_dir().join("index.db")
}

fn cur(s: &State<AppState>) -> Settings {
  s.settings.lock().unwrap_or_else(std::sync::PoisonError::into_inner).clone()
}

#[tauri::command]
#[specta::specta]
fn get_settings(state: State<AppState>) -> Settings {
  cur(&state)
}

#[tauri::command]
#[specta::specta]
fn save_settings(app: tauri::AppHandle, state: State<AppState>, value: Settings) -> Result<(), AppError> {
  settings::save(&value)?;
  let base = value.storage_base();
  if !base.as_os_str().is_empty() {
    let _ = app.asset_protocol_scope().allow_directory(&base, true);
  }
  *state.settings.lock()? = value;
  Ok(())
}

#[tauri::command]
#[specta::specta]
fn list_cases(state: State<AppState>) -> Vec<CaseMeta> {
  cases::list(&cur(&state).cases_path())
}

#[tauri::command]
#[specta::specta]
fn create_case(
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
fn load_case(state: State<AppState>, name: String) -> Result<CaseData, AppError> {
  let s = cur(&state);
  cases::load(&s.storage_base(), &s.cases_path(), &name)
}

#[tauri::command]
#[specta::specta]
fn delete_case(state: State<AppState>, name: String) -> Result<(), AppError> {
  cases::delete(&cur(&state).cases_path(), &name)
}

#[tauri::command]
#[specta::specta]
fn delete_all_cases(state: State<AppState>) -> Result<usize, AppError> {
  cases::delete_all(&cur(&state).cases_path())
}

#[tauri::command]
#[specta::specta]
fn add_note(state: State<AppState>, case_name: String, title: String, template: bool) -> Result<String, AppError> {
  let s = cur(&state);
  let p = cases::add_note(&s.cases_path(), &case_name, &title, template)?;
  Ok(settings::to_rel(&s.storage_base(), &p))
}

#[tauri::command]
#[specta::specta]
fn delete_note(state: State<AppState>, path: String) -> Result<(), AppError> {
  let p = cur(&state).resolve(&path)?;
  cases::delete_note(&p)
}

#[tauri::command]
#[specta::specta]
fn rename_note(state: State<AppState>, path: String, title: String) -> Result<String, AppError> {
  let s = cur(&state);
  let p = s.resolve(&path)?;
  let dest = cases::rename_note(&p, &title)?;
  Ok(settings::to_rel(&s.storage_base(), &dest))
}

#[tauri::command]
#[specta::specta]
fn read_note(state: State<AppState>, path: String) -> Result<String, AppError> {
  let p = cur(&state). resolve(&path)?;
  std::fs::read_to_string(p).map_err(AppError::from)
}

#[tauri::command]
#[specta::specta]
fn write_note(state: State<AppState>, path: String, content: String) -> Result<(), AppError> {
  let p = cur(&state).resolve(&path)?;
  files::write_atomic(&p, content.as_bytes())
}

#[tauri::command]
#[specta::specta]
fn save_image(state: State<AppState>, case_name: String, data_url: String) -> Result<String, AppError> {
  let s = cur(&state);
  let dir = cases::case_dir(&s.cases_path(), &case_name)?;
  let (meta, b64) = data_url.split_once(',').ok_or_else(|| AppError::Invalid("invalid data url".to_string()))?;
  let ext = meta.split('/').nth(1).and_then(|m| m.split(';').next()).unwrap_or("png");
  let bytes = base64::engine::general_purpose::STANDARD.decode(b64).map_err(|e| AppError::Other(e.to_string()))?;
  files::save_image(&dir, &bytes, ext)
}

#[tauri::command]
#[specta::specta]
fn read_canvas(state: State<AppState>, case_name: String) -> Result<Value, AppError> {
  let dir = cases::case_dir(&cur(&state).cases_path(), &case_name)?;
  Ok(cases::read_json(&dir, "canvas.json", serde_json::json!({"nodes": [], "edges": []})))
}

#[tauri::command]
#[specta::specta]
fn write_canvas(state: State<AppState>, case_name: String, canvas: Value) -> Result<(), AppError> {
  let dir = cases::case_dir(&cur(&state).cases_path(), &case_name)?;
  cases::write_json(&dir, "canvas.json", &canvas)
}

#[tauri::command]
#[specta::specta]
fn read_session(state: State<AppState>, case_name: String) -> Result<Value, AppError> {
  let dir = cases::case_dir(&cur(&state).cases_path(), &case_name)?;
  Ok(cases::read_json(&dir, ".session.json", Value::Null))
}

#[tauri::command]
#[specta::specta]
fn write_session(state: State<AppState>, case_name: String, session: Value) -> Result<(), AppError> {
  let dir = cases::case_dir(&cur(&state).cases_path(), &case_name)?;
  cases::write_json(&dir, ".session.json", &session)
}

#[tauri::command]
#[specta::specta]
fn save_case_meta(state: State<AppState>, meta: CaseMeta) -> Result<(), AppError> {
  let dir = cases::case_dir(&cur(&state).cases_path(), &meta.name)?;
  cases::write_meta(&dir, &meta)
}

const CASE_DOCS: &[&str] = &["creds.json", "findings.json", "objectives.json", "activity.json", "report.json"];

const SECRET_DOCS: &[&str] = &["creds.json"];

fn case_doc_name(name: &str) -> Result<&'static str, AppError> {
  CASE_DOCS
    .iter()
    .find(|f| **f == name)
    .copied()
    .ok_or_else(|| AppError::NotFound(format!("unknown case document: {name}")))
}

#[tauri::command]
#[specta::specta]
fn read_case_doc(state: State<AppState>, case_name: String, name: String) -> Result<Value, AppError> {
  let file = case_doc_name(&name)?;
  let dir = cases::case_dir(&cur(&state).cases_path(), &case_name)?;
  if SECRET_DOCS.contains(&file) {
    cases::read_secret_json(&dir, file, Value::Array(vec![]), &crypto::key()?)
  } else {
    Ok(cases::read_json(&dir, file, Value::Array(vec![])))
  }
}

#[tauri::command]
#[specta::specta]
fn write_case_doc(state: State<AppState>, case_name: String, name: String, value: Value) -> Result<(), AppError> {
  let file = case_doc_name(&name)?;
  let dir = cases::case_dir(&cur(&state).cases_path(), &case_name)?;
  if SECRET_DOCS.contains(&file) {
    cases::write_secret_json(&dir, file, &value, &crypto::key()?)
  } else {
    cases::write_json(&dir, file, &value)
  }
}

#[tauri::command]
#[specta::specta]
fn name_index(state: State<AppState>) -> files::NameIndex {
  files::build_name_index(&cur(&state).vault())
}

#[tauri::command]
#[specta::specta]
fn sync_index(state: State<AppState>) -> Result<SyncStats, AppError> {
  let s = cur(&state);
  let mut idx = state.index.lock()?;
  idx.sync(&s.storage_base(), &s.cases_path(), &s.vault(), &s.index_roots)
}

#[tauri::command]
#[specta::specta]
fn search(state: State<AppState>, query: String, filter: String, limit: Option<usize>) -> Result<Vec<Hit>, AppError> {
  state.index.lock()?.search(&query, &filter, limit.unwrap_or(60))
}

#[tauri::command]
#[specta::specta]
fn note_code_blocks(state: State<AppState>, path: String) -> Result<Vec<CodeBlock>, AppError> {
  let blocks = state.index.lock()?.code_blocks(&path)?;
  Ok(blocks
    .into_iter()
    .map(|(heading, code, line)| CodeBlock { heading, code, line })
    .collect())
}

#[tauri::command]
#[specta::specta]
fn load_rules(state: State<AppState>) -> RuleSet {
  rules::load(&cur(&state).user_rules_path())
}

#[tauri::command]
#[specta::specta]
fn service_map() -> Vec<rules::ServiceEntry> {
  rules::load_service_map()
}

#[tauri::command]
#[specta::specta]
fn load_finding_library(state: State<AppState>) -> findings::Library {
  findings::load(&cur(&state).user_findings_path())
}

#[tauri::command]
#[specta::specta]
fn export_report(
  state: State<AppState>,
  case_name: String,
  markdown: String,
  out_dir: String,
  formats: Vec<String>,
  name: String,
) -> Result<ReportPaths, AppError> {
  let s = cur(&state);
  let case_dir = cases::case_dir(&s.cases_path(), &case_name)?;
  let out = PathBuf::from(&out_dir);
  std::fs::create_dir_all(&out).map_err(|e| AppError::Other(e.to_string()))?;
  let md_path = export::build_bundle(&s.vault(), &case_dir, &out, &markdown)?;
  let mut paths = ReportPaths { markdown: md_path.clone(), pdf: None, html: None, docx: None };
  for fmt in &formats {
    let ext = match fmt.as_str() {
      "pdf" => "pdf",
      "html" => "html",
      "docx" => "docx",
      _ => continue,
    };
    let out_path = settings::safe_join(&out, &format!("{name}.{ext}"))?;
    if fmt == "pdf" {
      let template = s.resolve("RedString/templates/eisvogel.latex").ok();
      export::export_pdf(&s.pandoc_path, std::path::Path::new(&md_path), &out_path, template.as_deref())?;
    } else {
      export::export_doc(&s.pandoc_path, std::path::Path::new(&md_path), &out_path)?;
    }
    let p = out_path.to_string_lossy().into_owned();
    match fmt.as_str() {
      "pdf" => paths.pdf = Some(p),
      "html" => paths.html = Some(p),
      "docx" => paths.docx = Some(p),
      _ => {}
    }
  }
  Ok(paths)
}

#[tauri::command]
#[specta::specta]
fn export_data(out_dir: String, name: String, content: String) -> Result<String, AppError> {
  let out = PathBuf::from(&out_dir);
  std::fs::create_dir_all(&out).map_err(|e| AppError::Other(e.to_string()))?;
  let path = settings::safe_join(&out, &name)?;
  std::fs::write(&path, content).map_err(|e| AppError::Other(e.to_string()))?;
  Ok(path.to_string_lossy().into_owned())
}

// Write a data-url image to a user-chosen path (from the save dialog).
#[tauri::command]
#[specta::specta]
fn export_image(path: String, data_url: String) -> Result<String, AppError> {
  let (_, b64) = data_url
    .split_once(',')
    .ok_or_else(|| AppError::Invalid("invalid data url".to_string()))?;
  let bytes = base64::engine::general_purpose::STANDARD
    .decode(b64)
    .map_err(|e| AppError::Other(e.to_string()))?;
  let p = PathBuf::from(&path);
  if let Some(parent) = p.parent() {
    std::fs::create_dir_all(parent).map_err(|e| AppError::Other(e.to_string()))?;
  }
  std::fs::write(&p, bytes).map_err(|e| AppError::Other(e.to_string()))?;
  Ok(path)
}

#[tauri::command]
#[specta::specta]
fn environment(state: State<AppState>) -> EnvInfo {
  let s = cur(&state);
  EnvInfo {
    pandoc: export::pandoc_available(&s.pandoc_path),
    vault_exists: s.vault().is_dir(),
    cases_exists: s.cases_path().is_dir(),
  }
}

#[tauri::command]
#[specta::specta]
fn import_scan(path: String) -> Result<scan::ImportResult, AppError> {
  scan::parse_file(std::path::Path::new(&path))
}

#[tauri::command]
#[specta::specta]
fn load_payload_packs() -> Result<Vec<packs::PayloadEntry>, AppError> {
  Ok(packs::load_payloads())
}

#[tauri::command]
#[specta::specta]
fn list_packs() -> Vec<packs::PackSummary> {
  packs::summaries()
}

// Writes a working sample pack so a new user has something to open and copy.
#[tauri::command]
#[specta::specta]
fn create_example_pack() -> Result<String, AppError> {
  let dir = packs::create_example()?;
  Ok(dir.to_string_lossy().into_owned())
}

// Returns the plugins directory, creating it so the frontend can open it.
#[tauri::command]
#[specta::specta]
fn plugins_dir() -> Result<String, AppError> {
  let dir = settings::plugins_dir();
  std::fs::create_dir_all(&dir)?;
  Ok(dir.to_string_lossy().into_owned())
}

#[tauri::command]
#[specta::specta]
fn snapshot_case(state: State<AppState>, case_name: String) -> Result<archive::Snapshot, AppError> {
  let dir = cases::case_dir(&cur(&state).cases_path(), &case_name)?;
  archive::snapshot(&dir)
}

#[tauri::command]
#[specta::specta]
fn list_snapshots(state: State<AppState>, case_name: String) -> Result<Vec<archive::Snapshot>, AppError> {
  let dir = cases::case_dir(&cur(&state).cases_path(), &case_name)?;
  Ok(archive::list(&dir))
}

#[tauri::command]
#[specta::specta]
fn restore_snapshot(
  state: State<AppState>,
  case_name: String,
  snapshot_name: String,
  new_case: Option<String>,
) -> Result<String, AppError> {
  cases::restore_snapshot(
    &cur(&state).cases_path(),
    &case_name,
    &snapshot_name,
    new_case.as_deref(),
  )
}

#[tauri::command]
#[specta::specta]
fn export_case(state: State<AppState>, case_name: String, dest_dir: String) -> Result<String, AppError> {
  let dir = cases::case_dir(&cur(&state).cases_path(), &case_name)?;
  let dest = std::path::Path::new(&dest_dir).join(format!("{case_name}.zip"));
  archive::zip_dir(&dir, &dest)?;
  Ok(dest.to_string_lossy().into_owned())
}

#[tauri::command]
#[specta::specta]
fn export_all(state: State<AppState>, dest_dir: String) -> Result<String, AppError> {
  let root = cur(&state).cases_path();
  if !root.is_dir() {
    return Err(AppError::Invalid("no cases to export".to_string()));
  }
  let stamp = chrono::Local::now().format("%Y%m%d-%H%M%S").to_string();
  let dest = std::path::Path::new(&dest_dir).join(format!("RedString-export-{stamp}.zip"));
  archive::zip_dir(&root, &dest)?;
  Ok(dest.to_string_lossy().into_owned())
}

#[tauri::command]
#[specta::specta]
fn reference_sources() -> Vec<refs::SourceStatus> {
  refs::status()
}

#[tauri::command]
#[specta::specta]
fn sync_reference(state: State<AppState>, id: String) -> Result<usize, AppError> {
  let count = refs::sync(&id)?;
  state.index.lock()?.index_reference(&refs::reference_root(), &id)?;
  Ok(count)
}

#[tauri::command]
#[specta::specta]
fn remove_reference(state: State<AppState>, id: String) -> Result<(), AppError> {
  refs::remove(&id)?;
  state.index.lock()?.clear_reference(&id)?;
  Ok(())
}

#[tauri::command]
#[specta::specta]
fn read_reference(path: String) -> Result<String, AppError> {
  let rel = path
    .strip_prefix("@ref/")
    .ok_or_else(|| AppError::Invalid("not a reference path".to_string()))?;
  let full = settings::safe_join(&refs::reference_root(), rel)?;
  std::fs::read_to_string(full).map_err(AppError::from)
}

fn start_watcher(app: tauri::AppHandle) {
  use notify::{RecursiveMode, Watcher};
  let s = {
    let st: State<AppState> = app.state();
    cur(&st)
  };
  let (tx, rx) = std::sync::mpsc::channel();
  let Ok(mut watcher) = notify::recommended_watcher(move |res| {
    let _ = tx.send(res);
  }) else {
    return;
  };
  let cases = s.cases_path();
  if !cases.is_dir() || watcher.watch(&cases, RecursiveMode::Recursive).is_err() {
    return;
  }
  // Also watch the vault when it is set and separate from the cases dir.
  let vault = s.vault();
  if !vault.as_os_str().is_empty() && vault != cases && vault.is_dir() {
    let _ = watcher.watch(&vault, RecursiveMode::Recursive);
  }
  let cases_root = cases.clone();
  std::thread::spawn(move || {
    let _keep = watcher;
    let mut last = std::time::Instant::now();
    let mut last_cases = std::time::Instant::now();
    loop {
      match rx.recv_timeout(std::time::Duration::from_secs(2)) {
        Ok(Ok(ev)) => {
          let md = ev.paths.iter().any(|p| p.extension().is_some_and(|x| x == "md"));
          // A case folder added, removed or renamed outside the app sits directly
          // under the cases root. Tell the UI so its case list stays current.
          let case_change = ev.paths.iter().any(|p| p.parent() == Some(cases_root.as_path()));
          if case_change && last_cases.elapsed() > std::time::Duration::from_millis(500) {
            last_cases = std::time::Instant::now();
            let _ = app.emit("cases-changed", ());
          }
          if md && last.elapsed() > std::time::Duration::from_millis(800) {
            last = std::time::Instant::now();
            let st: State<AppState> = app.state();
            let s = cur(&st);
            if let Ok(stats) = st.index.lock().unwrap_or_else(std::sync::PoisonError::into_inner).sync(&s.storage_base(), &s.cases_path(), &s.vault(), &s.index_roots)
              && stats.indexed + stats.removed > 0 {
                let _ = app.emit("index-updated", &stats);
              }
          }
        }
        Ok(Err(_)) | Err(std::sync::mpsc::RecvTimeoutError::Timeout) => {}
        Err(_) => break,
      }
    }
  });
}

fn startup_index(app: tauri::AppHandle) {
  let st: State<AppState> = app.state();
  let s = cur(&st);
  let has_cases = s.cases_path().is_dir();
  let _ = app.emit("index-start", ());
  let mut stats = SyncStats::default();
  if has_cases
    && let Ok(done) = st
      .index
      .lock()
      .unwrap_or_else(std::sync::PoisonError::into_inner)
      .sync(&s.storage_base(), &s.cases_path(), &s.vault(), &s.index_roots)
  {
    stats = done;
  }
  let ref_root = refs::reference_root();
  for src in refs::status().into_iter().filter(|x| x.synced) {
    let _ = st
      .index
      .lock()
      .unwrap_or_else(std::sync::PoisonError::into_inner)
      .index_reference(&ref_root, &src.id);
  }
  let _ = app.emit("index-updated", &stats);
  if has_cases {
    start_watcher(app);
  }
}

fn specta_builder() -> tauri_specta::Builder<tauri::Wry> {
  tauri_specta::Builder::<tauri::Wry>::new().commands(tauri_specta::collect_commands![
    get_settings, save_settings, list_cases, create_case, load_case, delete_case, delete_all_cases, add_note,
    delete_note, rename_note, read_note, write_note, save_image, read_canvas, write_canvas, read_session,
    write_session, save_case_meta, read_case_doc, write_case_doc, name_index,
    sync_index, search, note_code_blocks, load_rules, service_map, load_finding_library, export_report, export_data,
    environment, import_scan, snapshot_case, list_snapshots, restore_snapshot, export_case, export_all, export_image,
    reference_sources, sync_reference, remove_reference, read_reference, load_payload_packs,
    list_packs, plugins_dir, create_example_pack
  ])
  .dangerously_cast_bigints_to_number()
}

// A binary rather than a test so it runs where the app's runtime DLLs resolve.
pub fn export_bindings() -> Result<(), AppError> {
  specta_builder()
    .export(specta_typescript::Typescript::default(), "../src/bindings.ts")
    .map_err(|e| AppError::Other(e.to_string()))
}

// Startup failures are unrecoverable and should abort the app.
#[allow(clippy::expect_used)]
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  let settings = settings::load();
  let index = Index::open(&index_db_path()).expect("open index db");
  let builder = specta_builder();
  tauri::Builder::default()
    .plugin(tauri_plugin_opener::init())
    .plugin(tauri_plugin_dialog::init())
    .manage(AppState { settings: Mutex::new (settings), index: Mutex::new(index) })
    .setup(|app| {
      let handle = app.handle().clone();
      let st: State<AppState> = handle.state();
      let s = cur(&st);
      let base = s.storage_base();
      if !base.as_os_str().is_empty() {
        let _ = app.asset_protocol_scope().allow_directory(&base, true);
      }
      std::thread::spawn(move || startup_index(handle));
      Ok(())
    })
    .invoke_handler(builder.invoke_handler())
    .run(tauri::generate_context!())
    .expect("error while running tauri application");
}
