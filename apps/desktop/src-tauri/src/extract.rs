//! Local extraction only. The file picker supplies roots, never the webview.
use quick_xml::{events::Event, Reader};
use std::{
    fs,
    io::{Cursor, Read},
    path::{Path, PathBuf},
};
use walkdir::WalkDir;

pub const TYPES: &[&str] = &["txt", "md", "markdown", "csv", "docx", "pdf"];
const MAX_BYTES: u64 = 12 * 1024 * 1024;
const MAX_TEXT: usize = 3 * 1024 * 1024;
const MAX_FILES: usize = 100;
const TOO_BIG: &str = "Texte extrait supérieur à 3 Mio";
const INVALID: &str = "Document illisible ou endommagé";

fn ext(path: &Path) -> String {
    path.extension()
        .and_then(|x| x.to_str())
        .unwrap_or_default()
        .to_ascii_lowercase()
}
fn skip(path: &Path) -> bool {
    let name = path.file_name().unwrap_or_default().to_string_lossy();
    name.starts_with('.')
        || name.starts_with("~$")
        || matches!(name.as_ref(), "node_modules" | "target" | "__pycache__")
}

pub fn collect(roots: Vec<PathBuf>, issues: &mut Vec<String>) -> Vec<PathBuf> {
    let mut files = Vec::new();
    let mut inspected = 0;
    'roots: for root in roots {
        if root.is_symlink() {
            issues.push("Lien symbolique ignoré".into());
            continue;
        }
        let direct = root.is_file();
        let iter = WalkDir::new(&root)
            .follow_links(false)
            .follow_root_links(false)
            .max_depth(12)
            .into_iter()
            .filter_entry(|e| e.depth() == 0 || !skip(e.path()));
        for result in iter {
            inspected += 1;
            if inspected > 10000 {
                issues.push("Parcours interrompu après 10 000 entrées.".into());
                break 'roots;
            }
            let Ok(entry) = result else {
                if issues.len() < 50 {
                    issues.push("Chemin inaccessible".into())
                }
                continue;
            };
            if !entry.file_type().is_file() {
                continue;
            }
            if !TYPES.contains(&ext(entry.path()).as_str()) {
                if direct {
                    issues.push(format!(
                        "{} · format non pris en charge",
                        entry.file_name().to_string_lossy()
                    ))
                }
                continue;
            }
            if files.len() >= MAX_FILES {
                issues.push("Lot limité à 100 fichiers. Choisis un sous-dossier.".into());
                break 'roots;
            }
            files.push(entry.into_path());
        }
    }
    files
}

fn docx(bytes: &[u8]) -> Result<String, &'static str> {
    let mut zip = zip::ZipArchive::new(Cursor::new(bytes)).map_err(|_| INVALID)?;
    let part = zip.by_name("word/document.xml").map_err(|_| INVALID)?;
    if part.size() > MAX_BYTES {
        return Err("XML du DOCX supérieur à 12 Mio");
    }
    let mut xml = Vec::new();
    part.take(MAX_BYTES + 1)
        .read_to_end(&mut xml)
        .map_err(|_| INVALID)?;
    if xml.len() as u64 > MAX_BYTES {
        return Err(TOO_BIG);
    }
    let mut reader = Reader::from_reader(xml.as_slice());
    let mut body = String::new();
    let mut text = false;
    loop {
        match reader.read_event().map_err(|_| INVALID)? {
            Event::Eof => break,
            Event::DocType(_) => return Err(INVALID),
            Event::Start(e) if e.local_name().as_ref() == b"t" => text = true,
            Event::End(e) if e.local_name().as_ref() == b"t" => text = false,
            Event::End(e) if e.local_name().as_ref() == b"p" => body.push('\n'),
            Event::Empty(e) if matches!(e.local_name().as_ref(), b"tab" | b"br" | b"cr") => {
                body.push(' ')
            }
            Event::Text(e) if text => body.push_str(&e.decode().map_err(|_| INVALID)?),
            Event::CData(e) if text => body.push_str(&e.decode().map_err(|_| INVALID)?),
            Event::GeneralRef(e) if text => {
                if let Some(ch) = e.resolve_char_ref().map_err(|_| INVALID)? {
                    body.push(ch)
                } else {
                    body.push_str(
                        quick_xml::escape::resolve_xml_entity(&e.decode().map_err(|_| INVALID)?)
                            .ok_or(INVALID)?,
                    )
                }
            }
            _ => {}
        }
        if body.len() > MAX_TEXT {
            return Err(TOO_BIG);
        }
    }
    Ok(body)
}

fn pdf(bytes: &[u8]) -> Result<Vec<(usize, String)>, &'static str> {
    let doc = pdf_extract::Document::load_mem(bytes).map_err(|_| INVALID)?;
    if doc.is_encrypted() {
        return Err("PDF protégé");
    }
    let count = doc.get_pages().len();
    if count > 300 {
        return Err("PDF de plus de 300 pages");
    }
    let mut total = 0;
    let mut pages = Vec::new();
    for i in 1..=count {
        let mut content = String::new();
        pdf_extract::output_doc_page(
            &doc,
            &mut pdf_extract::PlainTextOutput::new(&mut content),
            i as u32,
        )
        .map_err(|_| INVALID)?;
        total += content.len();
        if total > MAX_TEXT {
            return Err(TOO_BIG);
        }
        pages.push((i, content));
    }
    Ok(pages)
}

pub fn read(path: &Path) -> Result<Vec<(usize, String)>, &'static str> {
    let meta = fs::symlink_metadata(path).map_err(|_| INVALID)?;
    if !meta.is_file() {
        return Err(INVALID);
    }
    if meta.len() > MAX_BYTES {
        return Err("Fichier supérieur à 12 Mio");
    }
    let mut bytes = Vec::new();
    fs::File::open(path)
        .map_err(|_| INVALID)?
        .take(MAX_BYTES + 1)
        .read_to_end(&mut bytes)
        .map_err(|_| INVALID)?;
    if bytes.len() as u64 > MAX_BYTES {
        return Err("Fichier supérieur à 12 Mio");
    }
    let content = match ext(path).as_str() {
        "pdf" => return pdf(&bytes),
        "docx" => docx(&bytes)?,
        "txt" | "md" | "markdown" | "csv" => {
            String::from_utf8(bytes).map_err(|_| "Texte UTF-8 requis")?
        }
        _ => return Err("Format non pris en charge"),
    };
    if content.len() > MAX_TEXT {
        return Err(TOO_BIG);
    }
    if content.contains('\0') {
        return Err("Texte UTF-8 requis");
    }
    Ok(vec![(0, content)])
}
