// One typed read and write command per case document
use crate::case_docs::{
  ActivityEntry, Credential, CustodyItem, ExamProgress, Finding, HostProgress, Objective, ReportState, TimelineEvent,
};
use crate::cases;
use crate::doc_storage::{self, Storage};
use crate::error::AppError;
use crate::{AppState, cur};
use tauri::State;

macro_rules! case_doc {
  ($read:ident, $write:ident, $doc:ty, $file:literal, $storage:expr) => {
    #[tauri::command]
    #[specta::specta]
    pub fn $read(state: State<AppState>, case_name: String) -> Result<$doc, AppError> {
      let dir = cases::case_dir(&cur(&state).cases_path(), &case_name)?;
      doc_storage::read_doc(&dir, $file)
    }

    #[tauri::command]
    #[specta::specta]
    pub fn $write(state: State<AppState>, case_name: String, value: $doc) -> Result<(), AppError> {
      let dir = cases::case_dir(&cur(&state).cases_path(), &case_name)?;
      doc_storage::write_doc(&dir, $file, &value, $storage)
    }
  };
}

case_doc!(read_creds, write_creds, Vec<Credential>, "creds.json", Storage::Encrypted);
case_doc!(read_findings, write_findings, Vec<Finding>, "findings.json", Storage::Plain);
case_doc!(read_objectives, write_objectives, Vec<Objective>, "objectives.json", Storage::Plain);
case_doc!(read_activity, write_activity, Vec<ActivityEntry>, "activity.json", Storage::Plain);
case_doc!(read_report_state, write_report_state, ReportState, "report.json", Storage::Plain);
case_doc!(read_timeline, write_timeline, Vec<TimelineEvent>, "timeline.json", Storage::Plain);
case_doc!(read_custody, write_custody, Vec<CustodyItem>, "custody.json", Storage::Plain);
case_doc!(read_checklist, write_checklist, Vec<String>, "checklist.json", Storage::Plain);
case_doc!(read_exam_progress, write_exam_progress, ExamProgress, "points.json", Storage::Plain);
case_doc!(read_host_progress, write_host_progress, HostProgress, "host-progress.json", Storage::Plain);
