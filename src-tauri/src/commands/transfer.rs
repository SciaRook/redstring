// Moving data across the app boundary
//
// This includes report/file export, scan import, case snapshots
// and archives, and the reference-repository mirrors
use crate::error::AppError;
use crate::{archive, cases, cur, export, refs, scan, settings, AppState};
use base64::Engine;
use serde::Serialize;
use std::path::{Path, PathBuf};
use tauri::State;

#[derive(Serialize, specta::Type)]
#[serde(rename_all = "camelCase")]
pub(crate) struct ReportPaths {
  markdown: String,
  pdf: Option<String>,
  html: Option<String>,
  docx: Option<String>,
}

#[tauri::command]
#[specta::specta]
pub(crate) async fn export_report(
  state: State<'_, AppState>,
  case_name: String,
  markdown: String,
  out_dir: String,
  formats: Vec<String>,
  name: String,
) -> Result<ReportPaths, AppError> {
  let s = cur(&state);
  let case_dir = cases::case_dir(&s.cases_path(), &case_name)?;
  tauri::async_runtime::spawn_blocking(move || {
    let out = PathBuf::from(&out_dir);
    std::fs::create_dir_all(&out)?;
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
        export::export_pdf(&s.pandoc_path, Path::new(&md_path), &out_path, template.as_deref())?;
      } else {
        export::export_doc(&s.pandoc_path, Path::new(&md_path), &out_path)?;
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
  })
  .await?
}

#[tauri::command]
#[specta::specta]
pub(crate) fn export_data(out_dir: String, name: String, content: String) -> Result<String, AppError> {
  let out = PathBuf::from(&out_dir);
  std::fs::create_dir_all(&out)?;
  let path = settings::safe_join(&out, &name)?;
  std::fs::write(&path, content)?;
  Ok(path.to_string_lossy().into_owned())
}

// Write a data-url image to a user-chosen path (from the save dialog).
#[tauri::command]
#[specta::specta]
pub(crate) fn export_image(path: String, data_url: String) -> Result<String, AppError> {
  let (_, b64) = data_url
    .split_once(',')
    .ok_or_else(|| AppError::Invalid("invalid data url".to_string()))?;
  let bytes = base64::engine::general_purpose::STANDARD
    .decode(b64)
    .map_err(|e| AppError::Invalid(e.to_string()))?;
  let p = PathBuf::from(&path);
  if let Some(parent) = p.parent() {
    std::fs::create_dir_all(parent)?;
  }
  std::fs::write(&p, bytes)?;
  Ok(path)
}

#[tauri::command]
#[specta::specta]
pub(crate) async fn import_scan(path: String) -> Result<scan::ImportResult, AppError> {
  tauri::async_runtime::spawn_blocking(move || scan::parse_file(Path::new(&path))).await?
}

#[tauri::command]
#[specta::specta]
pub(crate) async fn snapshot_case(state: State<'_, AppState>, case_name: String) -> Result<archive::Snapshot, AppError> {
  let dir = cases::case_dir(&cur(&state).cases_path(), &case_name)?;
  tauri::async_runtime::spawn_blocking(move || archive::snapshot(&dir)).await?
}

#[tauri::command]
#[specta::specta]
pub(crate) fn list_snapshots(state: State<AppState>, case_name: String) -> Result<Vec<archive::Snapshot>, AppError> {
  let dir = cases::case_dir(&cur(&state).cases_path(), &case_name)?;
  Ok(archive::list(&dir))
}

#[tauri::command]
#[specta::specta]
pub(crate) async fn restore_snapshot(
  state: State<'_, AppState>,
  case_name: String,
  snapshot_name: String,
  new_case: Option<String>,
) -> Result<String, AppError> {
  let cases_path = cur(&state).cases_path();
  tauri::async_runtime::spawn_blocking(move || {
    cases::restore_snapshot(&cases_path, &case_name, &snapshot_name, new_case.as_deref())
  })
  .await?
}

#[tauri::command]
#[specta::specta]
pub(crate) async fn export_case(state: State<'_, AppState>, case_name: String, dest_dir: String) -> Result<String, AppError> {
  let dir = cases::case_dir(&cur(&state).cases_path(), &case_name)?;
  let dest = Path::new(&dest_dir).join(format!("{case_name}.zip"));
  tauri::async_runtime::spawn_blocking(move || {
    archive::zip_dir(&dir, &dest)?;
    Ok(dest.to_string_lossy().into_owned())
  })
  .await?
}

#[tauri::command]
#[specta::specta]
pub(crate) async fn export_all(state: State<'_, AppState>, dest_dir: String) -> Result<String, AppError> {
  let root = cur(&state).cases_path();
  if !root.is_dir() {
    return Err(AppError::Invalid("no cases to export".to_string()));
  }
  let stamp = chrono::Local::now().format("%Y%m%d-%H%M%S").to_string();
  let dest = Path::new(&dest_dir).join(format!("RedString-export-{stamp}.zip"));
  tauri::async_runtime::spawn_blocking(move || {
    archive::zip_dir(&root, &dest)?;
    Ok(dest.to_string_lossy().into_owned())
  })
  .await?
}

#[tauri::command]
#[specta::specta]
pub(crate) fn reference_sources() -> Result<Vec<refs::SourceStatus>, AppError> {
  Ok(refs::status())
}

#[tauri::command]
#[specta::specta]
pub(crate) async fn sync_reference(state: State<'_, AppState>, id: String) -> Result<usize, AppError> {
  let id_for_git = id.clone();
  let count = tauri::async_runtime::spawn_blocking(move || refs::sync(&id_for_git)).await??;
  state.index.lock()?.index_reference(&refs::reference_root(), &id)?;
  Ok(count)
}

#[tauri::command]
#[specta::specta]
pub(crate) fn remove_reference(state: State<AppState>, id: String) -> Result<(), AppError> {
  refs::remove(&id)?;
  state.index.lock()?.clear_reference(&id)?;
  Ok(())
}

#[tauri::command]
#[specta::specta]
pub(crate) fn read_reference(path: String) -> Result<String, AppError> {
  let rel = path
    .strip_prefix("@ref/")
    .ok_or_else(|| AppError::Invalid("not a reference path".to_string()))?;
  let full = settings::safe_join(&refs::reference_root(), rel)?;
  std::fs::read_to_string(full).map_err(AppError::from)
}
