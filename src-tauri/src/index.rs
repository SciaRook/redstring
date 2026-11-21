use crate::error::AppError;
use crate::files::skip_dir;
use crate::settings::to_rel;
use rusqlite::{Connection, params};
use serde::Serialize;
use std::collections::HashSet;
use std::fs;
use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;

#[derive(Debug, Clone, PartialEq)]
pub struct Section {
  pub heading: String,
  pub body: String,
  pub code: String,
  pub line: usize,
}

#[derive(Serialize, Debug, Clone, specta::Type)]
#[serde(rename_all = "camelCase")]
pub struct Hit {
  pub path: String,
  pub title: String,
  pub heading: String,
  pub line: i64,
  pub snippet: String,
  pub kind: String,
  pub in_code: bool,
}

#[derive(Serialize, Debug, Clone, Default, specta::Type)]
#[serde(rename_all = "camelCase")]
pub struct SyncStats {
  pub indexed: usize,
  pub removed: usize,
  pub total: usize,
}

fn fence_marker(line: &str) -> Option<(char, usize)> {
  let t = line.trim_start();
  let c = t.chars().next()?;
  if c != '`' && c != '~' {
    return None;
  }
  let n = t.chars().take_while(|&x| x == c).count();
  (n >= 3).then_some((c, n))
}

fn heading_of(line: &str) -> Option<(usize, String)> {
  let level = line.chars().take_while(|&c| c == '#').count();
  if level == 0 || level > 6 {
    return None;
  }
  let rest = &line[level..];
  if !rest.starts_with(' ') {
    return None;
  }
  let text = rest.trim().trim_end_matches('#').trim();
  (!text.is_empty()).then(|| (level, text.to_string()))
}

pub fn chunk(content: &str) -> Vec<Section> {
  let mut out = vec![];
  let mut stack: Vec<(usize, String)> = vec![];
  let mut cur = Section { heading: String::new(), body: String::new(), code: String::new(), line: 1 };
  let mut fence: Option<(char, usize)> = None;

  for (i, line) in content.lines().enumerate() {
    if let Some((c, n)) = fence {
      if fence_marker(line).is_some_and(|(c2, n2)| c2 == c && n2 >= n) && line.trim().chars().all(|x| x == c) {
        fence = None;
      } else {
        cur.code.push_str(line);
        cur.code.push('\n');
      }
      continue;
    }
    if let Some(m) = fence_marker(line) {
      fence = Some(m);
      continue;
    }
    if let Some((level, text)) = heading_of(line) {
      if !cur.heading.is_empty() || !cur.body.trim().is_empty() || !cur.code.trim().is_empty() {
        out.push(cur);
      }
      stack.retain(|(l, _)| *l < level);
      stack.push((level, text));
      let heading = stack.iter().map(|(_, t)| t.as_str()).collect::<Vec<_>>().join(" > ");
      cur = Section { heading, body: String::new(), code: String::new(), line: i + 1 };
      continue;
    }
    cur.body.push_str(line);
    cur.body.push('\n');
  }
  if !cur.body.trim().is_empty() || !cur.code.trim().is_empty() || !cur.heading.is_empty() {
    out.push(cur);
  }
  out
}

pub fn fts_query(q: &str) -> String {
  q.split_whitespace()
    .map(|t| t.chars().filter(|c| c.is_alphanumeric() || *c == '_' || *c == '.' || *c == '-').collect::<String>())
    .flat_map(|t| t.split(['-', '.']).map(str::to_string).collect::<Vec<_>>())
    .filter(|t| !t.is_empty())
    .map(|t| format!("\"{t}\"*"))
    .collect::<Vec<_>>()
    .join(" ")
}

pub struct Index {
  conn: Connection,
}

fn mtime(p: &Path) -> i64 {
  fs::metadata(p)
    .and_then(|m| m.modified())
    .ok()
    .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
    .map_or(0, |d| i64::try_from(d.as_millis()).unwrap_or(0))
}

impl Index {
  pub fn open(path: &Path) -> Result<Self, AppError> {
    if let Some(parent) = path.parent() {
      fs::create_dir_all(parent).map_err(AppError::from)?;
    }
    let conn = Connection::open(path).map_err(AppError::from)?;
    Self::init(conn)
  }

  #[cfg_attr(not(test), allow(dead_code))]
  pub fn memory() -> Result<Self, AppError> {
    Self::init(Connection::open_in_memory().map_err(AppError::from)?)
  }

  fn init(conn: Connection) -> Result<Self, AppError> {
    conn.execute_batch(
      "PRAGMA journal_mode=WAL;
            CREATE TABLE IF NOT EXISTS files(path TEXT PRIMARY KEY, mtime INTEGER NOT NULL);
            CREATE VIRTUAL TABLE IF NOT EXISTS sections USING fts5(
              path UNINDEXED, title, heading, body, code, kind UNINDEXED, line UNINDEXED,
              tokenize = 'unicode61 remove_diacritics 2'
            );",
    )
    .map_err(AppError::from)?;
    Ok(Self { conn })
  }

  pub fn index_file(&mut self, base: &Path, full: &Path, kind: &str) -> Result<(), AppError> {
    let rel = to_rel(base, full);
    let content = fs::read_to_string(full).map_err(AppError::from)?;
    let title = full.file_stem().unwrap_or_default().to_string_lossy().into_owned();
    let tx = self.conn.transaction().map_err(AppError::from)?;
    tx.execute("DELETE FROM sections WHERE path = ?1", [&rel]).map_err(AppError::from)?;
    for s in chunk(&content) {
      tx.execute(
        "INSERT INTO sections(path, title, heading, body, code, kind, line) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
        params![rel, title, s.heading, s.body, s.code, kind, i64::try_from(s.line).unwrap_or(0)],
      )
      .map_err(AppError::from)?;
    }
    tx.execute(
      "INSERT INTO files(path, mtime) VALUES (?1, ?2) ON CONFLICT(path) DO UPDATE SET mtime = excluded.mtime",
      params![rel, mtime(full)],
    )
    .map_err(AppError::from)?;
    tx.commit().map_err(AppError::from)
  }

  pub fn remove_file(&mut self, rel: &str) -> Result<(), AppError> {
    self.conn.execute("DELETE FROM sections WHERE path = ?1", [rel]).map_err(AppError::from)?;
    self.conn.execute("DELETE FROM files WHERE path = ?1", [rel]).map_err(AppError::from)?;
    Ok(())
  }

  pub fn clear_reference(&mut self, id: &str) -> Result<(), AppError> {
    self.conn
      .execute("DELETE FROM sections WHERE path LIKE ?1", [format!("@ref/{id}/%")])
      .map_err(AppError::from)?;
    Ok(())
  }

  pub fn index_reference(&mut self, ref_root: &std::path::Path, id: &str) -> Result<usize, AppError> {
    self.clear_reference(id)?;
    let dir = ref_root.join(id);
    let tx = self.conn.transaction().map_err(AppError::from)?;
    let mut count = 0;
    for e in walkdir::WalkDir::new(&dir)
      .into_iter()
      .filter_entry(|e| e.depth() == 0 || !e.file_name().to_string_lossy().starts_with('.'))
      .flatten()
    {
      if !e.file_type().is_file() {
        continue;
      }
      let ext = e.path().extension().and_then(|x| x.to_str()).unwrap_or("");
      if ext != "md" && ext != "markdown" {
        continue;
      }
      let Ok(content) = fs::read_to_string(e.path()) else {
        continue;
      };
      let rel = to_rel(&dir, e.path());
      let path = format!("@ref/{id}/{rel}");
      let title = e.path().file_stem().unwrap_or_default().to_string_lossy().into_owned();
      for s in chunk(&content) {
        tx.execute(
          "INSERT INTO sections(path, title, heading, body, code, kind, line) VALUES (?1, ?2, ?3, ?4, ?5, 'reference', ?6)",
          params![path, title, s.heading, s.body, s.code, i64::try_from(s.line).unwrap_or(0)],
        )
        .map_err(AppError::from)?;
      }
      count += 1;
    }
    tx.commit().map_err(AppError::from)?;
    Ok(count)
  }

  // Cases live under storage_base and are always indexed; vault notes are added when a
  // vault is set. Each root carries the base its paths are made relative to, so a note
  // opens via Settings::resolve regardless of which root it came from.
  pub fn sync(
    &mut self,
    storage_base: &Path,
    cases_path: &Path,
    vault: &Path,
    index_roots: &[String],
  ) -> Result<SyncStats, AppError> {
    let mut roots: Vec<(PathBuf, PathBuf, &str)> =
      vec![(cases_path.to_path_buf(), storage_base.to_path_buf(), "case")];
    if !vault.as_os_str().is_empty() {
      if index_roots.is_empty() {
        roots.push((vault.to_path_buf(), vault.to_path_buf(), "note"));
      } else {
        for r in index_roots {
          roots.push((vault.join(r), vault.to_path_buf(), "note"));
        }
      }
    }
    let known: Vec<(String, i64)> = {
      let mut stmt = self.conn.prepare("SELECT path, mtime FROM files").map_err(AppError::from)?;
      stmt.query_map([], |r| Ok((r.get(0)?, r.get(1)?)))
        .map_err(AppError::from)?
        .flatten()
        .collect()
    };
    let known_map: std::collections::HashMap<_, _> = known.into_iter().collect();
    let mut seen = HashSet::new();
    let mut stats = SyncStats::default();
    for (root, base, kind) in &roots {
      let walker = walkdir::WalkDir::new(root)
        .into_iter()
        .filter_entry(|e| e.depth() == 0 || !skip_dir(&e.file_name().to_string_lossy()));
      for e in walker.flatten() {
        if !e.file_type().is_file() || e.path().extension().is_none_or(|x| x != "md") {
          continue;
        }
        let rel = to_rel(base, e.path());
        if !seen.insert(rel.clone()) {
          continue;
        }
        if known_map.get(&rel) != Some(&mtime(e.path())) {
          self.index_file(base, e.path(), kind)?;
          stats.indexed += 1;
        }
      }
    }
    for rel in known_map.keys().filter(|k| !seen.contains(*k)) {
      self.remove_file(rel)?;
      stats.removed += 1;
    }
    stats.total = seen.len();
    Ok(stats)
  }

  pub fn search(&self, q: &str, filter: &str, limit: usize) -> Result<Vec<Hit>, AppError> {
    let expr = fts_query(q);
    if expr.is_empty() {
      return Ok(vec![]);
    }
    let expr = if filter == "code" { format!("{{code}} : ({expr})") } else { expr };
    let kind_clause = match filter {
      "note" => "AND kind = 'note'",
      "case" => "AND kind = 'case'",
      "reference" => "AND kind = 'reference'",
      "vault" => "AND kind IN ('note', 'case')",
      _ => "",
    };
    let sql = format!(
      "SELECT path, title, heading, line, kind,
        snippet(sections, 3, char(2), char(3), '...', 14),
        snippet(sections, 4, char(2), char(3), '...', 14)
      FROM sections WHERE sections MATCH ?1 {kind_clause}
      ORDER BY bm25(sections, 0.0, 10.0, 5.0, 1.0, 1.5) LIMIT ?2"
    );
    let mut stmt = self.conn.prepare(&sql).map_err(AppError::from)?;
    let rows = stmt
      .query_map(params![expr, i64::try_from(limit).unwrap_or(i64::MAX)], |r| {
        let body: String = r.get(5)?;
        let code: String = r.get(6)?;
        let in_code = filter == "code" || (!body.contains('\u{2}') && code.contains('\u{2}'));
        Ok(Hit {
          path: r.get(0)?,
          title: r.get(1)?,
          heading: r.get(2)?,
          line: r.get::<_, i64>(3)?,
          kind: r.get(4)?,
          snippet: if in_code { code } else { body },
          in_code,
        })
      })
      .map_err(AppError::from)?;
    Ok(rows.flatten().collect())
  }

  pub fn code_blocks(&self, path: &str) -> Result<Vec<(String, String ,i64)>, AppError> {
    let mut stmt = self
      .conn
      .prepare("SELECT heading, code, line FROM sections WHERE path = ?1 AND code != '' ORDER BY CAST(line AS INTEGER)")
      .map_err(AppError::from)?;
    let rows = stmt
      .query_map([path], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)))
      .map_err(AppError::from)?;
    Ok(rows.flatten().collect())
  }
}

#[cfg(test)]
mod tests {
  use super::*;

  const DOC: &str = "intro text\n# Tunnels\n## SSH dynamic\nuse proxychains\n```\n# add proxy here...\nsocks5 127.0.0.1 9999\n```\n## Plink\nplink.exe -R\n";

  #[test]
  fn chunk_ignores_headings_in_fences() {
    let s = chunk(DOC);
    let heads: Vec<_> = s.iter().map(|x| x.heading.as_str()).collect();
    assert_eq!(heads, vec!["", "Tunnels", "Tunnels > SSH dynamic", "Tunnels > Plink"]);
    assert!(s[2].code.contains("# add proxy here"));
    assert!(s[2].code.contains("socks5 127.0.0.1 9999"));
    assert_eq!(s[2].line, 3);
    assert_eq!(s[3].line, 9);
  }

  #[test]
  fn search_body_and_code() {
    let tmp = tempfile::tempdir().unwrap();
    let v = tmp.path();
    fs::create_dir_all(v.join("Cases/X/notes")).unwrap();
    fs::write(v.join("19. Tunnels.md"), DOC).unwrap();
    fs::write(v.join("Cases/X/notes/box.md"), "# box\nproxychains nmap\n").unwrap();
    let mut idx = Index::memory().unwrap();
    let cases = v.join("Cases");
    let st = idx.sync(v, &cases, v, &[]).unwrap();
    assert_eq!((st.indexed, st.total), (2, 2));
    assert_eq!(idx.sync(v, &cases, v, &[]).unwrap().indexed, 0);

    let all = idx.search("proxychains", "all", 10).unwrap();
    assert_eq!(all.len(), 2);
    let case_hits = idx.search("proxychains", "case", 10).unwrap();
    assert_eq!(case_hits[0].path, "Cases/X/notes/box.md");
    let code = idx.search("socks5", "code", 10).unwrap();
    assert_eq!(code.len(), 1);
    assert!(code[0].in_code);
    assert_eq!(code[0].heading, "Tunnels > SSH dynamic");
    assert!(idx.search("plink.exe", "all", 10).unwrap()[0].snippet.contains('\u{2}'));

    fs::remove_file(v.join("Cases/X/notes/box.md")).unwrap();
    assert_eq!(idx.sync(v, &cases, v, &[]).unwrap().removed, 1);
  }

  #[test]
  fn indexes_cases_without_a_vault() {
    let tmp = tempfile::tempdir().unwrap();
    // No vault: storage_base and cases_path are both the data dir.
    let data = tmp.path().join("data");
    fs::create_dir_all(data.join("X/notes")).unwrap();
    fs::write(data.join("X/notes/box.md"), "# box\nkerberoast svc\n").unwrap();

    let mut idx = Index::memory().unwrap();
    let st = idx.sync(&data, &data, Path::new(""), &[]).unwrap();
    assert_eq!((st.indexed, st.total), (1, 1));

    let hits = idx.search("kerberoast", "all", 10).unwrap();
    assert_eq!(hits.len(), 1);
    assert_eq!(hits[0].path, "X/notes/box.md");
    assert_eq!(idx.search("kerberoast", "case", 10).unwrap().len(), 1);
  }

  #[test]
  fn query_sanitizing() {
    assert_eq!(fts_query("ssh -L"), "\"ssh\"* \"L\"*");
    assert_eq!(fts_query("\"); DROP"), "\"DROP\"*");
  }

  #[test]
  fn reference_indexing() {
    let tmp = tempfile::tempdir().unwrap();
    let root = tmp.path();
    fs::create_dir_all(root.join("payloads/sql")).unwrap();
    fs::create_dir_all(root.join("payloads/.git")).unwrap();
    fs::write(root.join("payloads/sql/mssql.md"), "# MSSQL\nxp_cmdshell payload\n").unwrap();
    fs::write(root.join("payloads/.git/config"), "ignored\n").unwrap();
    let mut idx = Index::memory().unwrap();
    let n = idx.index_reference(root, "payloads").unwrap();
    assert_eq!(n, 1);
    let hits = idx.search("xp_cmdshell", "reference", 10).unwrap();
    assert_eq!(hits.len(), 1);
    assert_eq!(hits[0].kind, "reference");
    assert_eq!(hits[0].path, "@ref/payloads/sql/mssql.md");
    assert!(idx.search("xp_cmdshell", "note", 10).unwrap().is_empty());
    idx.clear_reference("payloads").unwrap();
    assert!(idx.search("xp_cmdshell", "reference", 10).unwrap().is_empty());
  }
}
