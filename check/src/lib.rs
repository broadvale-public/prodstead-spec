//! Reads a package written in prodstead-spec, version 1, and says if it is valid.
//!
//! `text` follows notation.txt, parts 1 and 2. `form` follows grammar.txt and vocabulary.txt.
//! `rules` follows rules.txt. These three are the tool `check`, and they say nothing about a build.
//! `judge` follows meaning.txt. The tool `verify` uses it on a running build.

pub mod form;
pub mod json;
pub mod judge;
pub mod rules;
pub mod text;

/// One reason why a package is not valid.
#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord)]
pub struct Problem {
    /// The line in the text, from 1.
    pub line: usize,
    /// "FORM", or the number of a rule, such as "R14".
    pub code: &'static str,
    pub message: String,
}

impl Problem {
    pub fn new(line: usize, code: &'static str, message: impl Into<String>) -> Self {
        Problem { line, code, message: message.into() }
    }
}

/// The problems of a package, in the order of its lines. A valid package has none.
/// The rules are read only when the form is right.
pub fn check(bytes: &[u8]) -> Vec<Problem> {
    let mut problems = match text::read(bytes).and_then(|parts| form::read(&parts)) {
        Ok(package) => rules::check(&package),
        Err(problems) => problems,
    };
    problems.sort();
    problems.dedup();
    problems
}
