// All the JSON documents a case keeps beside its notes
// Defining them here validates every write at the boundary
// TypeScript types are generated from them
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq, specta::Type)]
#[serde(rename_all = "lowercase")]
pub enum SecretType {
  Password,
  Hash,
  Key,
  Token,
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq, specta::Type)]
#[serde(rename_all = "lowercase")]
pub enum HashFormat {
  Ntlm,
  Ntlmv2,
  Lm,
  Netntlmv1,
  Netntlmv2,
  Kerberos,
  Dcc2,
  Bcrypt,
  Md5,
  Sha,
  Other,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, specta::Type)]
#[serde(rename_all = "camelCase")]
pub struct Credential {
  pub id: String,
  pub username: String,
  pub secret: String,
  #[serde(rename = "type")]
  pub secret_type: SecretType,
  pub domain: String,
  pub source: String,
  /// IDs of the canvas nodes this credential works on
  pub works_on: Vec<String>,
  pub notes: String,
  #[serde(default, skip_serializing_if = "Option::is_none")]
  pub hash_format: Option<HashFormat>,
  /// ID of the hash credential this password was cracked from
  #[serde(default, skip_serializing_if = "Option::is_none")]
  pub cracked_from: Option<String>,
  #[serde(default, skip_serializing_if = "Option::is_none")]
  pub captured_via: Option<String>,
  #[serde(default, skip_serializing_if = "Option::is_none")]
  pub captured_at: Option<String>,
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq, specta::Type)]
#[serde(rename_all = "lowercase")]
pub enum Severity {
  Info,
  Low,
  Medium,
  High,
  Critical,
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq, specta::Type)]
#[serde(rename_all = "lowercase")]
pub enum FindingStatus {
  Open,
  Exploited,
  Reported,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, specta::Type)]
#[serde(rename_all = "camelCase")]
pub struct EvidenceItem {
  pub id: String,
  /// Attachment file name inside the case
  pub image: String,
  #[serde(default, skip_serializing_if = "Option::is_none")]
  pub caption: Option<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, specta::Type)]
#[serde(rename_all = "camelCase")]
pub struct Finding {
  pub id: String,
  pub title: String,
  pub severity: Severity,
  /// Free-text host, used when no canvas node is linked
  #[serde(default, skip_serializing_if = "Option::is_none")]
  pub host: Option<String>,
  pub status: FindingStatus,
  pub description: String,
  /// Business/technical impact if the finding is exploited
  #[serde(default, skip_serializing_if = "Option::is_none")]
  pub impact: Option<String>,
  #[serde(default, skip_serializing_if = "Option::is_none")]
  pub cwe: Option<String>,
  #[serde(default, skip_serializing_if = "Option::is_none")]
  pub cve: Option<String>,
  #[serde(default, skip_serializing_if = "Option::is_none")]
  pub references: Option<Vec<String>>,
  #[serde(default, skip_serializing_if = "Option::is_none")]
  pub remediation: Option<String>,
  /// CVSS vector string
  #[serde(default, skip_serializing_if = "Option::is_none")]
  pub cvss: Option<String>,
  /// IDs of the affected canvas nodes
  #[serde(default, skip_serializing_if = "Option::is_none")]
  pub assets: Option<Vec<String>>,
  #[serde(default, skip_serializing_if = "Option::is_none")]
  pub evidence: Option<Vec<EvidenceItem>>,
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq, specta::Type)]
#[serde(rename_all = "kebab-case")]
pub enum TimelinePhase {
  InitialAccess,
  Execution,
  Persistence,
  PrivilegeEscalation,
  DefenseEvasion,
  CredentialAccess,
  Discovery,
  LateralMovement,
  Collection,
  CommandAndControl,
  Exfiltration,
  Impact,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, specta::Type)]
#[serde(rename_all = "camelCase")]
pub struct TimelineEvent {
  pub id: String,
  /// ISO 8601 UTC, when it happened on the system
  pub when: String,
  /// Host the artefact came from
  pub system: String,
  pub event: String,
  /// Artefact the event was derived from
  pub source: String,
  pub phase: TimelinePhase,
}

/// One exhibit in the chain-of-custody register
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, specta::Type)]
#[serde(rename_all = "camelCase")]
pub struct CustodyItem {
  pub id: String,
  pub exhibit: String,
  pub description: String,
  /// Where or whom it was acquired from
  pub source: String,
  /// UTC, from a datetime-local input
  pub acquired_at: String,
  pub acquired_by: String,
  /// Integrity hash, algorithm and value
  pub hash: String,
  /// Where the item is held
  pub storage: String,
  pub notes: String,
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq, specta::Type)]
#[serde(rename_all = "kebab-case")]
pub enum ObjectiveStatus {
  NotStarted,
  InProgress,
  Achieved,
  NotAchieved,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, specta::Type)]
#[serde(rename_all = "camelCase")]
pub struct Objective {
  pub id: String,
  pub title: String,
  pub status: ObjectiveStatus,
  /// A crown-jewel objective
  pub primary: bool,
  /// How it was achieved
  pub notes: String,
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq, specta::Type)]
#[serde(rename_all = "lowercase")]
pub enum ActivityKind {
  Note,
  Command,
  Cred,
  Flag,
  Exploit,
  Access,
  Scan,
  Payload,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, specta::Type)]
#[serde(rename_all = "camelCase")]
pub struct ActivityEntry {
  pub id: String,
  /// ISO 8601 UTC
  pub ts: String,
  pub kind: ActivityKind,
  pub text: String,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq, specta::Type)]
#[serde(rename_all = "camelCase")]
pub struct Cover {
  pub on: bool,
  pub classification: String,
  pub subtitle: String,
  /// Attachment file name inside the case
  pub logo: String,
}

/// The report builder's edits on top of the generated sections, keyed by section ID
#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq, specta::Type)]
#[serde(rename_all = "camelCase")]
pub struct ReportState {
  pub overrides: BTreeMap<String, String>,
  pub on: BTreeMap<String, bool>,
  pub order: Vec<String>,
  pub cover: Cover,
  pub redact: bool,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq, specta::Type)]
#[serde(rename_all = "camelCase")]
pub struct MachineProgress {
  pub points: u32,
  pub local: bool,
  pub proof: bool,
  pub screenshot: bool,
}

/// The exam dashboard's scoring, keyed by node ID
#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq, specta::Type)]
#[serde(rename_all = "camelCase")]
pub struct ExamProgress {
  /// Zero until set
  pub target_points: u32,
  pub machines: BTreeMap<String, MachineProgress>,
  pub report_done: BTreeMap<String, bool>,
}

/// The generic dashboard's ticks, keyed by node ID
#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq, specta::Type)]
#[serde(rename_all = "camelCase")]
pub struct HostProgress {
  pub hosts_done: BTreeMap<String, bool>,
}

#[cfg(test)]
mod tests {
  use super::*;
  use serde_json::json;

  #[test]
  fn reads_a_credential_as_the_frontend_writes_it() {
    let credential: Credential = serde_json::from_value(json!({
      "id": "c1", "username": "svc", "secret": "aad3:8846", "type": "hash", "domain": "CORP",
      "source": "secretsdump", "worksOn": ["n1"], "notes": "", "hashFormat": "ntlm"
    }))
    .unwrap();
    assert_eq!(credential.secret_type, SecretType::Hash);
    assert_eq!(credential.hash_format, Some(HashFormat::Ntlm));
    assert_eq!(credential.works_on, vec!["n1"]);
  }

  #[test]
  fn leaves_unset_optional_fields_out() {
    let item = EvidenceItem { id: "e".into(), image: "shot.png".into(), caption: None };
    assert_eq!(serde_json::to_value(&item).unwrap(), json!({ "id": "e", "image": "shot.png" }));
  }

  #[test]
  fn uses_kebab_case_for_multi_word_choices() {
    let event: TimelineEvent = serde_json::from_value(json!({
      "id": "t", "when": "2026-01-01T00:00:00Z", "system": "WS01", "event": "logon",
      "source": "Security.evtx", "phase": "privilege-escalation"
    }))
    .unwrap();
    assert_eq!(event.phase, TimelinePhase::PrivilegeEscalation);
    assert_eq!(serde_json::to_value(ObjectiveStatus::NotAchieved).unwrap(), json!("not-achieved"));
  }

  #[test]
  fn rejects_a_document_with_a_missing_field() {
    let missing_id = json!({ "ts": "2026-01-01T00:00:00Z", "kind": "note", "text": "hi" });
    assert!(serde_json::from_value::<ActivityEntry>(missing_id).is_err());
  }

  #[test]
  fn rejects_an_unknown_choice() {
    let bad = json!({ "id": "o", "title": "DA", "status": "done", "primary": true, "notes": "" });
    assert!(serde_json::from_value::<Objective>(bad).is_err());
  }
}
