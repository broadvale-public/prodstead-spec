//! notation.txt, parts 1 and 2: the lines, the pieces, the levels and the basic values.

use crate::Problem;

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Piece {
    Text(String),
    Word(String),
}

/// One line, with the parts that belong to it.
#[derive(Debug)]
pub struct Part {
    pub line: usize,
    pub pieces: Vec<Piece>,
    pub block: Vec<Part>,
}

impl std::fmt::Display for Part {
    fn fmt(&self, f: &mut std::fmt::Formatter) -> std::fmt::Result {
        for (index, piece) in self.pieces.iter().enumerate() {
            let space = if index == 0 { "" } else { " " };
            match piece {
                Piece::Word(word) => write!(f, "{space}{word}")?,
                Piece::Text(text) => write!(f, "{space}\"{text}\"")?,
            }
        }
        Ok(())
    }
}

impl Part {
    /// The first piece when it is a word. A TEXT is no key word.
    pub fn key(&self) -> &str {
        match self.pieces.first() {
            Some(Piece::Word(word)) => word,
            _ => "\"",
        }
    }
}

fn form(line: usize, message: impl Into<String>) -> Problem {
    Problem::new(line, "FORM", message)
}

/// N1 to N5. Gives the parts at level 0.
pub fn read(bytes: &[u8]) -> Result<Vec<Part>, Vec<Problem>> {
    let text = std::str::from_utf8(bytes).map_err(|error| {
        let line = 1 + bytes[..error.valid_up_to()].iter().filter(|b| **b == b'\n').count();
        vec![form(line, "the text is not UTF-8")]
    })?;
    let mut problems = Vec::new();
    // The open parts, one for each level.
    let mut open: Vec<Part> = Vec::new();
    let mut top = Vec::new();
    for (index, raw) in text.split('\n').enumerate() {
        let line = index + 1;
        if raw.contains(['\t', '\r']) {
            problems.push(form(line, "a tab or a carriage return is not allowed"));
            continue;
        }
        let spaces = raw.len() - raw.trim_start_matches(' ').len();
        let pieces = match split(&raw[spaces..]) {
            Ok(pieces) => pieces,
            Err(message) => {
                problems.push(form(line, message));
                continue;
            }
        };
        if pieces.is_empty() {
            continue;
        }
        if spaces % 2 == 1 {
            problems.push(form(line, "the number of spaces at the start is not even"));
            continue;
        }
        let level = spaces / 2;
        if level > open.len() {
            problems.push(form(line, "this line is more than one level deeper than the line before it"));
            continue;
        }
        close(&mut open, &mut top, level);
        open.push(Part { line, pieces, block: Vec::new() });
    }
    close(&mut open, &mut top, 0);
    if problems.is_empty() { Ok(top) } else { Err(problems) }
}

/// Puts each open part of this level or deeper into the block that it belongs to.
fn close(open: &mut Vec<Part>, top: &mut Vec<Part>, level: usize) {
    while open.len() > level {
        if let Some(part) = open.pop() {
            match open.last_mut() {
                Some(above) => above.block.push(part),
                None => top.push(part),
            }
        }
    }
}

/// N2 and N4 for a line without the spaces at its start.
fn split(line: &str) -> Result<Vec<Piece>, &'static str> {
    let mut pieces = Vec::new();
    let mut rest = line;
    loop {
        // Here a piece, a comment or the end stands next.
        if rest.is_empty() || rest.starts_with("--") {
            return Ok(pieces);
        }
        if let Some(inside) = rest.strip_prefix('"') {
            let (text, after) = text_piece(inside)?;
            pieces.push(Piece::Text(text));
            rest = after;
            if !rest.is_empty() && !rest.starts_with(' ') {
                return Err("a space must stand after a TEXT");
            }
        } else {
            let end = rest.find([' ', '"']).unwrap_or(rest.len());
            if rest[end..].starts_with('"') {
                return Err("a double quote stands inside a piece");
            }
            pieces.push(Piece::Word(rest[..end].to_string()));
            rest = &rest[end..];
        }
        let after = rest.trim_start_matches(' ');
        if rest.len() - after.len() > 1 && !after.is_empty() && !after.starts_with("--") {
            return Err("more than one space stands between two pieces");
        }
        rest = after;
    }
}

/// Reads a TEXT after its first double quote. Gives the TEXT and what stands after it.
fn text_piece(inside: &str) -> Result<(String, &str), &'static str> {
    let mut text = String::new();
    let mut chars = inside.char_indices();
    while let Some((at, c)) = chars.next() {
        match c {
            '"' => return Ok((text, &inside[at + 1..])),
            '\\' => match chars.next() {
                Some((_, next @ ('"' | '\\'))) => text.push(next),
                _ => return Err("in a TEXT, a backslash stands only before \" or \\"),
            },
            _ => text.push(c),
        }
    }
    Err("a TEXT does not end on its line")
}

const RESERVED: [&str; 11] =
    ["state", "starter", "done", "product", "yes", "no", "nothing", "asked", "before", "now", "today"];

pub fn is_name(word: &str) -> bool {
    word.starts_with(|c: char| c.is_ascii_lowercase())
        && word
            .split('-')
            .all(|group| !group.is_empty() && group.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit()))
        && !is_reserved(word)
}

pub fn is_reserved(word: &str) -> bool {
    RESERVED.contains(&word)
}

fn is_digits(word: &str) -> bool {
    !word.is_empty() && word.bytes().all(|b| b.is_ascii_digit())
}

pub fn is_whole_number(word: &str) -> bool {
    is_digits(word) && (word == "0" || !word.starts_with('0'))
}

pub fn is_number(word: &str) -> bool {
    let word = word.strip_prefix('-').unwrap_or(word);
    match word.split_once('.') {
        Some((whole, part)) => is_whole_number(whole) && is_digits(part),
        None => is_whole_number(word),
    }
}

pub fn is_time(word: &str) -> bool {
    let two = |part: &str, most: u8| part.len() == 2 && is_digits(part) && part.parse::<u8>().is_ok_and(|n| n <= most);
    word.split_once(':').is_some_and(|(hour, minute)| two(hour, 23) && two(minute, 59))
}

pub fn is_zone(word: &str) -> bool {
    word.split('/').all(|group| {
        group.starts_with(|c: char| c.is_ascii_alphabetic())
            && group.bytes().all(|b| b.is_ascii_alphanumeric() || b"_+-".contains(&b))
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn basic_values() {
        for good in ["order", "skip-a-day", "step2", "a-2"] {
            assert!(is_name(good), "{good}");
        }
        for bad in ["", "Order", "2nd", "a--b", "a-", "-a", "state", "asked", "a_b", "é"] {
            assert!(!is_name(bad), "{bad}");
        }
        for good in ["0", "500", "-3", "2.5", "0.05"] {
            assert!(is_number(good), "{good}");
        }
        for bad in ["01", "1.", ".5", "+3", "-", "1.2.3", "", "--1"] {
            assert!(!is_number(bad), "{bad}");
        }
        assert!(is_time("21:00") && is_time("00:59"));
        assert!(!is_time("24:00") && !is_time("1:00") && !is_time("10:60") && !is_time("+1:00"));
        assert!(is_zone("Asia/Kolkata") && is_zone("UTC") && is_zone("America/Argentina/Buenos_Aires"));
        assert!(!is_zone("Asia/") && !is_zone("5/A") && !is_zone(""));
    }

    #[test]
    fn pieces() {
        let word = |w: &str| Piece::Word(w.into());
        let text = |t: &str| Piece::Text(t.into());
        assert_eq!(split(r#"idea "a -- \"b\" \\"   -- note"#), Ok(vec![word("idea"), text(r#"a -- "b" \"#)]));
        assert_eq!(split("a--b c  "), Ok(vec![word("a--b"), word("c")]));
        assert_eq!(split("-- all"), Ok(vec![]));
        for bad in ["a  b", r#"a "b"#, r#""b"c"#, r#"a"b""#, r#""\n""#, r#""b"-- c"#] {
            assert!(split(bad).is_err(), "{bad}");
        }
    }
}
