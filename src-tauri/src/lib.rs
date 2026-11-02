mod settings;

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

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  let settings = settings::load();
  tauri::Builder::default()
    .plugin(tauri_plugin_opener::init())
    .manage(AppState { settings: Mutex::new(settings) })
    .invoke_handler(tauri::generate_handler![get_settings, save_settings])
    .run(tauri::generate_context!())
    .expect("error while running tauri application");
}
