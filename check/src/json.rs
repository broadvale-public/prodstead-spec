//! JSON, as much as the talk between `verify` and an adapter needs.

use std::collections::BTreeMap;
use std::fmt;

#[derive(Debug, Clone, PartialEq)]
pub enum Json {
    Null,
    Bool(bool),
    Number(f64),
    Text(String),
    List(Vec<Json>),
    Map(BTreeMap<String, Json>),
}

static NULL: Json = Json::Null;

impl Json {
    /// The value under a key. Null when there is none.
    pub fn get(&self, key: &str) -> &Json {
        match self {
            Json::Map(map) => map.get(key).unwrap_or(&NULL),
            _ => &NULL,
        }
    }

    pub fn text(&self) -> Option<&str> {
        if let Json::Text(text) = self { Some(text) } else { None }
    }

    pub fn list(&self) -> &[Json] {
        if let Json::List(list) = self { list } else { &[] }
    }

    pub fn map(&self) -> impl Iterator<Item = (&String, &Json)> {
        let map = if let Json::Map(map) = self { Some(map) } else { None };
        map.into_iter().flatten()
    }

    pub fn of<const N: usize>(pairs: [(&str, Json); N]) -> Json {
        Json::Map(pairs.into_iter().map(|(key, value)| (key.to_string(), value)).collect())
    }

    pub fn read(text: &str) -> Result<Json, String> {
        let mut reader = Reader { chars: text.chars().collect(), at: 0 };
        let value = reader.value(0)?;
        reader.space();
        if reader.at < reader.chars.len() { Err(reader.wrong("the end")) } else { Ok(value) }
    }
}

impl From<&str> for Json {
    fn from(text: &str) -> Json {
        Json::Text(text.to_string())
    }
}

impl fmt::Display for Json {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        match self {
            Json::Null => write!(f, "null"),
            Json::Bool(yes) => write!(f, "{yes}"),
            Json::Number(number) => write!(f, "{number}"),
            Json::Text(text) => quoted(f, text),
            Json::List(list) => {
                write!(f, "[")?;
                for (index, value) in list.iter().enumerate() {
                    write!(f, "{}{value}", if index == 0 { "" } else { ", " })?;
                }
                write!(f, "]")
            }
            Json::Map(map) => {
                write!(f, "{{")?;
                for (index, (key, value)) in map.iter().enumerate() {
                    write!(f, "{}", if index == 0 { "" } else { ", " })?;
                    quoted(f, key)?;
                    write!(f, ": {value}")?;
                }
                write!(f, "}}")
            }
        }
    }
}

fn quoted(f: &mut fmt::Formatter, text: &str) -> fmt::Result {
    write!(f, "\"")?;
    for c in text.chars() {
        match c {
            '"' => write!(f, "\\\"")?,
            '\\' => write!(f, "\\\\")?,
            c if (c as u32) < 0x20 => write!(f, "\\u{:04x}", c as u32)?,
            c => write!(f, "{c}")?,
        }
    }
    write!(f, "\"")
}

struct Reader {
    chars: Vec<char>,
    at: usize,
}

impl Reader {
    fn wrong(&self, want: &str) -> String {
        format!("this is not JSON: {want} is missing at character {}", self.at + 1)
    }

    fn space(&mut self) {
        while self.chars.get(self.at).is_some_and(|c| c.is_ascii_whitespace()) {
            self.at += 1;
        }
    }

    fn take(&mut self, want: char) -> bool {
        self.space();
        let found = self.chars.get(self.at) == Some(&want);
        self.at += usize::from(found);
        found
    }

    fn must(&mut self, want: char) -> Result<(), String> {
        if self.take(want) { Ok(()) } else { Err(self.wrong(&format!("\"{want}\""))) }
    }

    fn value(&mut self, depth: usize) -> Result<Json, String> {
        if depth > 100 {
            return Err("this JSON is too deep".into());
        }
        self.space();
        match self.chars.get(self.at) {
            Some('{') => {
                self.at += 1;
                let mut map = BTreeMap::new();
                if self.take('}') {
                    return Ok(Json::Map(map));
                }
                loop {
                    self.space();
                    let key = self.string()?;
                    self.must(':')?;
                    map.insert(key, self.value(depth + 1)?);
                    if !self.take(',') {
                        break;
                    }
                }
                self.must('}').map(|()| Json::Map(map))
            }
            Some('[') => {
                self.at += 1;
                let mut list = Vec::new();
                if self.take(']') {
                    return Ok(Json::List(list));
                }
                loop {
                    list.push(self.value(depth + 1)?);
                    if !self.take(',') {
                        break;
                    }
                }
                self.must(']').map(|()| Json::List(list))
            }
            Some('"') => self.string().map(Json::Text),
            _ => {
                let start = self.at;
                while self.chars.get(self.at).is_some_and(|c| c.is_ascii_alphanumeric() || "+-.".contains(*c)) {
                    self.at += 1;
                }
                let word: String = self.chars[start..self.at].iter().collect();
                match word.as_str() {
                    "null" => Ok(Json::Null),
                    "true" => Ok(Json::Bool(true)),
                    "false" => Ok(Json::Bool(false)),
                    word if word.starts_with(|c: char| c == '-' || c.is_ascii_digit()) => {
                        word.parse().map(Json::Number).map_err(|_| self.wrong("a number"))
                    }
                    _ => Err(self.wrong("a value")),
                }
            }
        }
    }

    fn string(&mut self) -> Result<String, String> {
        self.must('"')?;
        let mut text = String::new();
        loop {
            let c = *self.chars.get(self.at).ok_or_else(|| self.wrong("a quote"))?;
            self.at += 1;
            match c {
                '"' => return Ok(text),
                '\\' => {
                    let c = *self.chars.get(self.at).ok_or_else(|| self.wrong("a letter"))?;
                    self.at += 1;
                    text.push(match c {
                        'n' => '\n',
                        't' => '\t',
                        'r' => '\r',
                        'b' => '\u{8}',
                        'f' => '\u{c}',
                        'u' => self.unicode()?,
                        '"' | '\\' | '/' => c,
                        _ => return Err(self.wrong("a letter after \\")),
                    });
                }
                c => text.push(c),
            }
        }
    }

    fn unicode(&mut self) -> Result<char, String> {
        let first = self.hex()?;
        if !(0xD800..0xDC00).contains(&first) {
            return Ok(char::from_u32(first).unwrap_or('\u{FFFD}'));
        }
        if self.chars.get(self.at) != Some(&'\\') || self.chars.get(self.at + 1) != Some(&'u') {
            return Ok('\u{FFFD}');
        }
        self.at += 2;
        let second = self.hex()?;
        let code = (0xDC00..0xE000).contains(&second).then(|| 0x10000 + ((first - 0xD800) << 10) + (second - 0xDC00));
        Ok(code.and_then(char::from_u32).unwrap_or('\u{FFFD}'))
    }

    fn hex(&mut self) -> Result<u32, String> {
        let digits: String = self.chars.iter().skip(self.at).take(4).collect();
        self.at += 4;
        (digits.len() == 4).then(|| u32::from_str_radix(&digits, 16).ok()).flatten().ok_or_else(|| self.wrong("a code"))
    }
}
