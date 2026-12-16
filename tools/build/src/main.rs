use std::collections::{BTreeSet, HashMap};
use std::fs;
use std::path::{Path, PathBuf};
use std::process::ExitCode;
use std::time::Instant;

use lightningcss::stylesheet::{MinifyOptions, ParserOptions, PrinterOptions, StyleSheet};
use oxc_allocator::Allocator;
use oxc_codegen::{Codegen, CodegenOptions, CommentOptions};
use oxc_minifier::{CompressOptions, MangleOptions, Minifier, MinifierOptions};
use oxc_parser::Parser;
use oxc_span::SourceType;
use regex::Regex;
use walkdir::WalkDir;

const SKIP_DIRS: &[&str] = &[".git", ".github", "tools", "dist", "node_modules", "target"];
const SKIP_FILES: &[&str] = &["README.md", ".gitignore"];

struct Stats {
    files: usize,
    before: u64,
    after: u64,
}

fn main() -> ExitCode {
    let args: Vec<String> = std::env::args().collect();
    let source = PathBuf::from(args.get(1).map(String::as_str).unwrap_or("."));
    let output = PathBuf::from(args.get(2).map(String::as_str).unwrap_or("dist"));
    let started = Instant::now();

    match build(&source, &output) {
        Ok(stats) => {
            let saved = 100.0 - (stats.after as f64 / stats.before.max(1) as f64) * 100.0;
            println!(
                "Built {} files into {} in {:.2}s. HTML, CSS and JS: {} KB -> {} KB ({saved:.1}% smaller)",
                stats.files,
                output.display(),
                started.elapsed().as_secs_f64(),
                stats.before / 1024,
                stats.after / 1024
            );
            ExitCode::SUCCESS
        }
        Err(error) => {
            eprintln!("Build failed: {error}");
            ExitCode::FAILURE
        }
    }
}

fn build(source: &Path, output: &Path) -> Result<Stats, String> {
    if output.exists() {
        fs::remove_dir_all(output).map_err(|e| format!("could not clear {}: {e}", output.display()))?;
    }
    fs::create_dir_all(output).map_err(|e| e.to_string())?;

    let mut files: Vec<PathBuf> = Vec::new();
    let output_abs = fs::canonicalize(output).map_err(|e| e.to_string())?;
    for entry in WalkDir::new(source).into_iter().filter_entry(|entry| {
        let name = entry.file_name().to_string_lossy();
        if entry.depth() == 1 && entry.file_type().is_dir() && SKIP_DIRS.contains(&name.as_ref()) {
            return false;
        }
        fs::canonicalize(entry.path()).map(|path| path != output_abs).unwrap_or(true)
    }) {
        let entry = entry.map_err(|e| e.to_string())?;
        if !entry.file_type().is_file() {
            continue;
        }
        let relative = entry.path().strip_prefix(source).map_err(|e| e.to_string())?.to_path_buf();
        if relative.components().count() == 1 && SKIP_FILES.contains(&relative.to_string_lossy().as_ref()) {
            continue;
        }
        files.push(relative);
    }
    files.sort();

    let mut graph: HashMap<String, Vec<String>> = HashMap::new();
    let mut stats = Stats { files: 0, before: 0, after: 0 };

    for relative in &files {
        let path = source.join(relative);
        let name = slash(relative);
        let bytes = fs::read(&path).map_err(|e| format!("{name}: {e}"))?;
        let text_file = matches!(extension(relative).as_str(), "js" | "css" | "html");
        if text_file {
            stats.before += bytes.len() as u64;
        }
        let out = output.join(relative);
        if let Some(parent) = out.parent() {
            fs::create_dir_all(parent).map_err(|e| e.to_string())?;
        }

        let result: Vec<u8> = match extension(relative).as_str() {
            "js" if name != "sw.js" => {
                let text = String::from_utf8(bytes).map_err(|e| format!("{name}: {e}"))?;
                let (code, imports) = minify_js(&name, &text, true)?;
                graph.insert(name.clone(), imports.iter().map(|import| resolve(&name, import)).collect());
                code.into_bytes()
            }
            "css" => {
                let text = String::from_utf8(bytes).map_err(|e| format!("{name}: {e}"))?;
                minify_css(&name, &text)?.into_bytes()
            }
            _ => bytes,
        };
        if text_file {
            stats.after += result.len() as u64;
        }
        stats.files += 1;
        fs::write(&out, result).map_err(|e| format!("{name}: {e}"))?;
    }

    let scripts: Vec<String> = files.iter().map(|file| slash(file)).filter(|file| file.starts_with("js/") && file.ends_with(".js")).collect();
    let styles: Vec<String> = files.iter().map(|file| slash(file)).filter(|file| file.starts_with("css/") && file.ends_with(".css")).collect();
    let pages: Vec<String> = files.iter().map(|file| slash(file)).filter(|file| !file.contains('/') && file.ends_with(".html")).collect();

    for page in &pages {
        let text = fs::read_to_string(source.join(page)).map_err(|e| format!("{page}: {e}"))?;
        let before = text.len() as u64;
        let html = build_html(page, &text, &graph)?;
        stats.after = stats.after - before + html.len() as u64;
        fs::write(output.join(page), html).map_err(|e| format!("{page}: {e}"))?;
    }

    if files.iter().any(|file| slash(file) == "sw.js") {
        let text = fs::read_to_string(source.join("sw.js")).map_err(|e| format!("sw.js: {e}"))?;
        let before = text.len() as u64;
        let worker = shell_list(&text, &pages, &styles, &scripts)?;
        let (code, _) = minify_js("sw.js", &worker, false)?;
        stats.after = stats.after - before + code.len() as u64;
        fs::write(output.join("sw.js"), code).map_err(|e| format!("sw.js: {e}"))?;
    }

    Ok(stats)
}

fn slash(path: &Path) -> String {
    path.components().map(|part| part.as_os_str().to_string_lossy().into_owned()).collect::<Vec<_>>().join("/")
}

fn extension(path: &Path) -> String {
    path.extension().map(|ext| ext.to_string_lossy().to_lowercase()).unwrap_or_default()
}

fn resolve(from: &str, import: &str) -> String {
    if !import.starts_with('.') {
        return import.to_string();
    }
    let mut parts: Vec<&str> = from.split('/').collect();
    parts.pop();
    for piece in import.split('/') {
        match piece {
            "." | "" => {}
            ".." => {
                parts.pop();
            }
            other => parts.push(other),
        }
    }
    parts.join("/")
}

fn minify_js(name: &str, text: &str, module: bool) -> Result<(String, Vec<String>), String> {
    let allocator = Allocator::default();
    let source_type = if module { SourceType::mjs() } else { SourceType::script() };
    let parsed = Parser::new(&allocator, text, source_type).parse();
    if parsed.fatal_error || parsed.diagnostics.has_errors() {
        let messages: Vec<String> = parsed.diagnostics.errors().map(|error| error.to_string()).collect();
        return Err(format!("{name}: could not parse: {}", messages.join("; ")));
    }
    let mut imports: Vec<String> = if module { parsed.module_record.requested_modules.keys().map(|key| key.to_string()).collect() } else { Vec::new() };
    imports.sort();
    let mut program = parsed.program;
    let options = MinifierOptions {
        mangle: Some(MangleOptions { top_level: Some(false), ..MangleOptions::default() }),
        mangle_properties: None,
        compress: Some(CompressOptions::default()),
    };
    let minified = Minifier::new(options).minify(&allocator, &mut program);
    let code = Codegen::new()
        .with_options(CodegenOptions { minify: true, comments: CommentOptions::disabled(), ..CodegenOptions::default() })
        .with_scoping(minified.scoping)
        .build(&program)
        .code;
    Ok((code, imports))
}

fn minify_css(name: &str, text: &str) -> Result<String, String> {
    let mut sheet = StyleSheet::parse(text, ParserOptions { filename: name.to_string(), ..ParserOptions::default() })
        .map_err(|error| format!("{name}: {error}"))?;
    sheet.minify(MinifyOptions::default()).map_err(|error| format!("{name}: {error}"))?;
    let printed = sheet
        .to_css(PrinterOptions { minify: true, ..PrinterOptions::default() })
        .map_err(|error| format!("{name}: {error}"))?;
    Ok(printed.code)
}

fn closure(entries: &[String], graph: &HashMap<String, Vec<String>>) -> BTreeSet<String> {
    let mut seen: BTreeSet<String> = BTreeSet::new();
    let mut stack: Vec<String> = entries.to_vec();
    while let Some(file) = stack.pop() {
        for dependency in graph.get(&file).map(Vec::as_slice).unwrap_or(&[]) {
            if graph.contains_key(dependency) && seen.insert(dependency.clone()) {
                stack.push(dependency.clone());
            }
        }
    }
    for entry in entries {
        seen.remove(entry);
    }
    seen
}

fn build_html(page: &str, text: &str, graph: &HashMap<String, Vec<String>>) -> Result<String, String> {
    let script_src = Regex::new(r#"<script type="module" src="([^"]+)"></script>"#).unwrap();
    let inline_module = Regex::new(r#"(?s)<script type="module">(.*?)</script>"#).unwrap();

    let mut html = text.to_string();
    let mut entries: Vec<String> = Vec::new();
    let mut anchor: Option<usize> = None;

    for capture in script_src.captures_iter(text) {
        let src = capture.get(1).unwrap().as_str().to_string();
        anchor.get_or_insert(capture.get(0).unwrap().start());
        entries.push(resolve(page, &src));
    }

    let mut replacements: Vec<(std::ops::Range<usize>, String)> = Vec::new();
    for capture in inline_module.captures_iter(text) {
        let body = capture.get(1).unwrap().as_str();
        let (code, imports) = minify_js(&format!("{page} inline module"), body, true)?;
        for import in &imports {
            entries.push(resolve(page, import));
        }
        anchor.get_or_insert(capture.get(0).unwrap().start());
        replacements.push((capture.get(0).unwrap().range(), format!("<script type=\"module\">{code}</script>")));
    }
    for (range, replacement) in replacements.into_iter().rev() {
        html.replace_range(range, &replacement);
    }

    let mut preload: Vec<String> = Vec::new();
    let mut wanted: BTreeSet<String> = closure(&entries, graph);
    for entry in &entries {
        if !text.contains(&format!("src=\"{entry}\"")) && graph.contains_key(entry) {
            wanted.insert(entry.clone());
        }
    }
    for module in wanted {
        let href = module.clone();
        if html.contains(&format!("rel=\"modulepreload\" href=\"{href}\"")) {
            continue;
        }
        preload.push(format!("<link rel=\"modulepreload\" href=\"{href}\">"));
    }
    if anchor.is_some() && !preload.is_empty() {
        if let Some(position) = html.find("<script type=\"module\"") {
            html.insert_str(position, &preload.join(""));
        }
    }

    Ok(collapse_whitespace(&html))
}

fn collapse_whitespace(html: &str) -> String {
    let comment = Regex::new(r"(?s)<!--.*?-->").unwrap();
    let raw = Regex::new(r"(?is)<(pre|textarea|script|style)\b.*?</(pre|textarea|script|style)>").unwrap();
    let mut out = String::with_capacity(html.len());
    let mut last = 0;
    for found in raw.find_iter(html) {
        out.push_str(&squeeze(&comment.replace_all(&html[last..found.start()], "")));
        out.push_str(found.as_str());
        last = found.end();
    }
    out.push_str(&squeeze(&comment.replace_all(&html[last..], "")));
    out
}

fn squeeze(text: &str) -> String {
    let mut out = String::with_capacity(text.len());
    let mut pending: Option<char> = None;
    for character in text.chars() {
        if character.is_whitespace() {
            if character == '\n' || pending.is_none() {
                pending = Some(if character == '\n' { '\n' } else { ' ' });
            }
        } else {
            if let Some(space) = pending.take() {
                out.push(space);
            }
            out.push(character);
        }
    }
    if let Some(space) = pending {
        out.push(space);
    }
    out
}

fn shell_list(text: &str, pages: &[String], styles: &[String], scripts: &[String]) -> Result<String, String> {
    let list = Regex::new(r"(?s)const SHELL_FILES = \[(.*?)\];").unwrap();
    let capture = list.captures(text).ok_or("sw.js: SHELL_FILES not found")?;
    let item = Regex::new(r"'([^']*)'").unwrap();
    let mut entries: Vec<String> = item.captures_iter(capture.get(1).unwrap().as_str()).map(|c| c[1].to_string()).collect();
    for file in pages.iter().chain(styles).chain(scripts) {
        if !entries.contains(file) {
            entries.push(file.clone());
        }
    }
    let joined = entries.iter().map(|entry| format!("'{entry}'")).collect::<Vec<_>>().join(", ");
    let range = capture.get(0).unwrap().range();
    let mut worker = text.to_string();
    worker.replace_range(range, &format!("const SHELL_FILES = [{joined}];"));
    Ok(worker)
}
