use serde::{Deserialize, Serialize};
use specta::Type;
use tauri_specta::Event;

use crate::index::SyncStats;

// A full reindex has begun
#[derive(Serialize, Deserialize, Clone, Type, Event)]
pub struct IndexStart;

// A sync pass finished. Reports how many notes were indexed and removed
#[derive(Serialize, Deserialize, Clone, Type, Event)]
pub struct IndexUpdated(pub SyncStats);

// A case folder was added, removed or renamed outside the app, resulting in a stale case list
#[derive(Serialize, Deserialize, Clone, Type, Event)]
pub struct CasesChanged;
