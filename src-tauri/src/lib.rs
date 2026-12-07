mod archive;
mod case_doc_commands;
mod case_docs;
mod cases;
mod commands;
mod crypto;
mod doc_storage;
mod error;
mod events;
mod export;
mod files;
mod findings;
mod index;
mod refs;
mod rules;
mod scan;
mod settings;

use case_doc_commands::{
  read_activity, read_checklist, read_creds, read_custody, read_exam_progress, read_findings, read_host_progress,
  read_objectives, read_report_state, read_timeline, write_activity, write_checklist, write_creds, write_custody,
  write_exam_progress, write_findings, write_host_progress, write_objectives, write_report_state, write_timeline,
};

#[allow(clippy::wildcard_imports)]
use commands::*;
use error::AppError;
use events::{CasesChanged, IndexStart, IndexUpdated};
use index::{Index, SyncStats};
use settings::Settings;
use std::path::PathBuf;
use std::sync::Mutex;
use tauri::{Manager, State};
use tauri_specta::Event;

pub(crate) struct AppState {
  pub(crate) settings: Mutex<Settings>,
  pub(crate) index: Mutex<Index>,
}

fn index_db_path() -> PathBuf {
  settings::config_dir().join("index.db")
}

pub(crate) fn cur(s: &State<AppState>) -> Settings {
  s.settings.lock().unwrap_or_else(std::sync::PoisonError::into_inner).clone()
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
            let _ = CasesChanged.emit(&app);
          }
          if md && last.elapsed() > std::time::Duration::from_millis(800) {
            last = std::time::Instant::now();
            let st: State<AppState> = app.state();
            let s = cur(&st);
            if let Ok(stats) = st.index.lock().unwrap_or_else(std::sync::PoisonError::into_inner).sync(&s.storage_base(), &s.cases_path(), &s.vault(), &s.index_roots)
              && stats.indexed + stats.removed > 0 {
                let _ = IndexUpdated(stats).emit(&app);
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
  let _ = IndexStart.emit(&app);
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
  let _ = IndexUpdated(stats).emit(&app);
  if has_cases {
    start_watcher(app);
  }
}

fn specta_builder() -> tauri_specta::Builder<tauri::Wry> {
  tauri_specta::Builder::<tauri::Wry>::new()
  // Every failure arrives as a typed result, which means the frontend has to handle it
  .error_handling(tauri_specta::ErrorHandlingMode::Result)
  .commands(tauri_specta::collect_commands![
    get_settings, save_settings, list_cases, create_case, load_case, delete_case, delete_all_cases, add_note,
    delete_note, rename_note, read_note, write_note, save_image, read_canvas, write_canvas, read_session,
    write_session, save_case_meta, read_creds, write_creds, read_findings, write_findings, read_objectives,
    write_objectives, read_activity, write_activity, read_report_state, write_report_state, read_timeline,
    write_timeline, read_custody, write_custody, read_checklist, write_checklist, read_exam_progress,
    write_exam_progress, read_host_progress, write_host_progress, name_index,
    search, load_rules, service_map, load_finding_library, export_report, export_data,
    environment, import_scan, snapshot_case, list_snapshots, restore_snapshot, export_case, export_all, export_image,
    reference_sources, sync_reference, remove_reference, read_reference
  ])
  .events(tauri_specta::collect_events![IndexStart, IndexUpdated, CasesChanged])
  .dangerously_cast_bigints_to_number()
}

// A binary rather than a test so it runs where the app's runtime DLLs resolve
pub fn export_bindings() -> Result<(), AppError> {
  specta_builder()
    .export(specta_typescript::Typescript::default(), "../src/bindings.ts")
    .map_err(|e| AppError::Io(e.to_string()))
}

// Startup failures are unrecoverable and should abort the app
#[allow(clippy::expect_used)]
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  let settings = settings::load();
  let index = Index::open(&index_db_path()).expect("open index db");
  let builder = specta_builder();
  tauri::Builder::default()
    .plugin(tauri_plugin_opener::init())
    .plugin(tauri_plugin_dialog::init())
    .manage(AppState { settings: Mutex::new(settings), index: Mutex::new(index) })
    .invoke_handler(builder.invoke_handler())
    .setup(move |app| {
      builder.mount_events(app);
      let handle = app.handle().clone();
      let st: State<AppState> = handle.state();
      let s = cur(&st);
      let base = s.storage_base();
      if !base.as_os_str().is_empty() {
        let _ = app.asset_protocol_scope().allow_directory(&base, true);
      }
      let vault = s.vault();
      if !vault.as_os_str().is_empty() && vault != base {
        let _ = app.asset_protocol_scope().allow_directory(&vault, true);
      }
      std::thread::spawn(move || startup_index(handle));
      Ok(())
    })
    .run(tauri::generate_context!())
    .expect("error while running tauri application");
}
