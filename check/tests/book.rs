//! The packages in the book. A block of code in book/*.md starts with one of these lines:
//!   ```package             a whole package, which is valid
//!   ```package wrong R16   a whole package, which fails only R16
//!   ```part                lines that stand together in examples/right/tool-shelf.package
//!   ```part stock          lines that stand together in examples/right/stock.package
//! A block with only ``` is not tested.

use std::collections::BTreeSet;
use std::path::PathBuf;

fn root(path: &str) -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("..").join(path)
}

/// The first line and the text of each block of code.
fn blocks(page: &str) -> Vec<(String, String)> {
    let mut out: Vec<(String, String)> = Vec::new();
    let mut inside = false;
    for line in page.lines() {
        match line.strip_prefix("```") {
            Some(info) if !inside => {
                out.push((info.to_string(), String::new()));
                inside = true;
            }
            Some(_) => inside = false,
            None if inside => {
                let text = &mut out.last_mut().unwrap().1;
                text.push_str(line);
                text.push('\n');
            }
            None => {}
        }
    }
    assert!(!inside, "a block of code does not end");
    out
}

#[test]
fn the_book_is_right() {
    let (mut packages, mut parts) = (0, 0);
    for entry in std::fs::read_dir(root("book")).unwrap() {
        let path = entry.unwrap().path();
        for (info, text) in blocks(&std::fs::read_to_string(&path).unwrap()) {
            let words: Vec<&str> = info.split(' ').collect();
            let place = format!("{}: {info}\n{text}", path.display());
            match words[..] {
                ["package", ref rest @ ..] => {
                    packages += 1;
                    let want: BTreeSet<&str> = match rest {
                        [] => BTreeSet::new(),
                        ["wrong", rule] => BTreeSet::from([*rule]),
                        _ => panic!("{place}"),
                    };
                    let problems = prodstead_check::check(text.as_bytes());
                    assert_eq!(problems.iter().map(|p| p.code).collect::<BTreeSet<_>>(), want, "{place}{problems:#?}");
                }
                ["part", ref rest @ ..] => {
                    parts += 1;
                    let file = rest.first().unwrap_or(&"tool-shelf");
                    let whole = std::fs::read_to_string(root(&format!("examples/right/{file}.package"))).unwrap();
                    assert!(format!("\n{whole}").contains(&format!("\n{text}")), "not in {file}.package: {place}");
                }
                [""] => {}
                _ => panic!("unknown block: {place}"),
            }
        }
    }
    assert!(packages > 3 && parts > 10);
}
