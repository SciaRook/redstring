use crate::error::AppError;
use crate::files::{build_name_index, resolve_attachment, resolve_note, NameIndex};
use regex::Regex;
use std::fs;
use std::path::Path;
use std::process::Command;
use std::sync::OnceLock;

// Use this unless the user supplies their own at RedString/templates/eisvogel.latex
const EISVOGEL_TEMPLATE: &str = include_str!("../templates/eisvogel.latex");

const PDF_HEADER: &str = r"\usepackage{fvextra}
\fvset{breaklines=true,breakanywhere=true}
\DefineVerbatimEnvironment{verbatim}{Verbatim}{breaklines,breakanywhere}
\makeatletter
\@ifundefined{pandocbounded}{}{%
  \let\RSorigbounded\pandocbounded
  \renewcommand{\pandocbounded}[1]{\par\noindent\begin{center}\RSorigbounded{#1}\end{center}}%
}
\makeatother
";

// The pattern is a compile-time constant and cannot fail to parse.
#[allow(clippy::expect_used)]
fn embed_re() -> &'static Regex {
  static R: OnceLock<Regex> = OnceLock::new();
  R.get_or_init(|| Regex::new(r"!\[\[([^\]]+)\]\]").expect("valid static regex"))
}

#[allow(clippy::expect_used)]
fn link_re() -> &'static Regex {
  static R: OnceLock<Regex> = OnceLock::new();
  R.get_or_init(|| Regex::new(r"\[\[([^\]]+)\]\]").expect("valid static regex"))
}

pub fn convert_links(
  md: &str,
  idx: &NameIndex,
  vault: &Path,
  case_dir: &Path,
  media_prefix: &str,
) -> (String, Vec<String>) {
  let mut media = vec![];
  let out = embed_re().replace_all(md, |c: &regex::Captures| {
    let inner = &c[1];
    let name = inner.split('|').next().unwrap_or(inner).trim();
    match resolve_attachment(idx, Some(case_dir), vault, inner) {
      Some(p) => {
        let file = p.file_name().unwrap_or_default().to_string_lossy().into_owned();
        media.push(p.to_string_lossy().into_owned());
        format!("![]({media_prefix}{file})")
      }
      None => format!("`missing image: {name}`"),
    }
  });
  let out = link_re().replace_all(&out, |c: &regex::Captures| {
    let inner = &c[1];
    let mut parts = inner.splitn(2, '|');
    let target = parts.next().unwrap_or(inner);
    let label = parts.next().unwrap_or(target.split('#').next().unwrap_or(target));
    match resolve_note(idx, target) {
      Some(rel) => format!("[{label}]({})", rel.replace(' ', "%20")),
      None => label.to_string(),
    }
  });
  (out.into_owned(), media)
}

pub fn build_bundle(
  vault: &Path,
  case_dir: &Path,
  out_dir: &Path,
  markdown: &str,
) -> Result<String, AppError> {
  let idx = build_name_index(vault);
  fs::create_dir_all(out_dir.join("media"))?;
  let (converted, media) = convert_links(markdown, &idx, vault, case_dir, "media/");
  for m in media {
    let src = Path::new(&m);
    if let Some(name) = src.file_name() {
      let _ = fs::copy(src, out_dir.join("media").join(name));
    }
  }
  let md_path = out_dir.join("report.md");
  fs::write(&md_path, converted)?;
  Ok(md_path.to_string_lossy().into_owned())
}

fn runs(path: &Path) -> bool {
  Command::new(path).arg("--version").output().is_ok_and(|o| o.status.success())
}

fn configured_path(configured: &str) -> Option<std::path::PathBuf> {
  let c = configured.trim();
  if c.is_empty() || c == "pandoc" {
    return None;
  }
  let p = Path::new(c);
  if p.is_absolute() && p.is_file() {
    Some(p.to_path_buf())
  } else {
    None
  }
}

pub fn resolve_pandoc(configured: &str) -> Option<std::path::PathBuf> {
  if let Some(p) = configured_path(configured)
    && runs(&p) {
      return Some(p);
    }
  if runs(Path::new("pandoc")) {
    return Some(Path::new("pandoc").to_path_buf());
  }
  let mut candidates: Vec<std::path::PathBuf> = vec![];
  if let Some(local) = dirs::data_local_dir() {
    candidates.push(local.join("Pandoc").join("pandoc.exe"));
  }
  candidates.push(Path::new("C:/Program Files/Pandoc/pandoc.exe").to_path_buf());
  candidates.push(Path::new("/usr/bin/pandoc").to_path_buf());
  candidates.push(Path::new("/usr/local/bin/pandoc").to_path_buf());
  candidates.into_iter().find(|p| p.is_file() && runs(p))
}

pub fn pandoc_available(pandoc: &str) -> bool {
  resolve_pandoc(pandoc).is_some()
}

pub fn export_pdf(pandoc: &str, md_path: &Path, pdf_path: &Path, template: Option<&Path>) -> Result<(), AppError> {
  let pandoc = resolve_pandoc(pandoc)
    .ok_or_else(|| AppError::NotFound("pandoc not found. Install it with: winget install JohnMacFarlane.Pandoc".to_string()))?;
  let dir = md_path.parent().unwrap_or(Path::new("."));
  let header = dir.join("report-header.tex");
  fs::write(&header, PDF_HEADER)?;
  let mut cmd = Command::new(pandoc);
  cmd.arg(md_path)
    .arg("-o")
    .arg(pdf_path)
    .arg("--pdf-engine=xelatex")
    .arg("--from=markdown-raw_tex")
    .arg("--toc")
    .arg("--columns=40")
    .arg("-V")
    .arg("colorlinks=true")
    .arg("--include-in-header")
    .arg(&header)
    .arg("--resource-path")
    .arg(dir);
  let bundled = dir.join("report-template.latex");
  let template_path = match template {
    Some(t) if t.is_file() => t.to_path_buf(),
    _ => {
      fs::write(&bundled, EISVOGEL_TEMPLATE)?;
      bundled
    }
  };
  cmd.arg("--template").arg(&template_path);
  let out = cmd.output()?;
  if out.status.success() {
    Ok(())
  } else {
    Err(AppError::External(String::from_utf8_lossy(&out.stderr).into_owned()))
  }
}

pub fn export_doc(pandoc: &str, md_path: &Path, out_path: &Path) -> Result<(), AppError> {
  let pandoc = resolve_pandoc(pandoc)
    .ok_or_else(|| AppError::NotFound("pandoc not found. Install it with: winget install JohnMacFarlane.Pandoc".to_string()))?;
  let mut cmd = Command::new(pandoc);
  cmd.arg(md_path)
    .arg("-o")
    .arg(out_path)
    .arg("--from=markdown-raw_tex")
    .arg("--standalone")
    .arg("--toc")
    .arg("--resource-path")
    .arg(md_path.parent().unwrap_or(Path::new(".")));
  let out = cmd.output()?;
  if out.status.success() {
    Ok(())
  } else {
    Err(AppError::External(String::from_utf8_lossy(&out.stderr).into_owned()))
  }
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn converts_embed_and_links() {
    let tmp = tempfile::tempdir().unwrap();
    let v = tmp.path();
    fs::create_dir_all(v.join("Cases/X/images")).unwrap();
    fs::write(v.join("Cases/X/images/shot.png"), b"x").unwrap();
    fs::write(v.join("Notes.md"), "# n").unwrap();
    let idx = build_name_index(v);
    let (out, media) = convert_links(
      "see ![[shot.png|200]] and [[Notes#Heading|the notes]] plus [[Gone]]",
      &idx,
      v,
      &v.join("Cases/X"),
      "media/",
    );
    assert!(out.contains("![](media/shot.png)"));
    assert!(out.contains("[the notes](Notes.md)"));
    assert!(out.contains("plus Gone"));
    assert_eq!(media.len(), 1);
  }

  #[test]
  fn configured_path_requires_absolute_existing_file() {
    assert!(configured_path("").is_none());
    assert!(configured_path("  ").is_none());
    assert!(configured_path("pandoc").is_none());
    assert!(configured_path("pandoc.exe").is_none());
    assert!(configured_path("relative/pandoc").is_none());

    let tmp = tempfile::tempdir().unwrap();
    let bin = tmp.path().join("pandoc-bin");
    std::fs::write(&bin, b"x").unwrap();
    assert_eq!(configured_path(bin.to_str().unwrap()), Some(bin.clone()));

    assert!(configured_path(tmp.path().join("missing").to_str().unwrap()).is_none());
  }
}
