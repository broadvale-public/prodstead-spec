//! grammar.txt and vocabulary.txt: from parts to a package.

use crate::Problem;
use crate::text::{Part, Piece, is_name, is_number, is_reserved, is_time, is_zone};

/// A NAME that points at a part, and the line where it stands.
#[derive(Debug)]
pub struct Ref {
    pub line: usize,
    pub name: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Kind {
    Text,
    TextAnyCase,
    Number,
    Money,
    YesOrNo,
    Date,
    Time,
    Moment,
    Span,
    File,
    OneOf(String),
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Count {
    One,
    OneOrNone,
    Many,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Action {
    Creates,
    Reads,
    Changes,
    Removes,
}

impl Action {
    pub fn word(self) -> &'static str {
        match self {
            Action::Creates => "creates",
            Action::Reads => "reads",
            Action::Changes => "changes",
            Action::Removes => "removes",
        }
    }
}

#[derive(Debug, Default)]
pub struct Package {
    pub platforms: Vec<Ref>,
    pub lists: Vec<List>,
    pub actors: Vec<Actor>,
    pub things: Vec<Thing>,
    pub access: Vec<Access>,
    pub flows: Vec<Flow>,
    pub statements: Vec<Statement>,
}

#[derive(Debug)]
pub struct List {
    pub line: usize,
    pub name: String,
    pub items: Vec<Item>,
}

#[derive(Debug)]
pub struct Item {
    pub line: usize,
    pub name: String,
    pub has_text: bool,
}

#[derive(Debug)]
pub struct Actor {
    pub line: usize,
    pub name: String,
    pub kind: ActorKind,
}

#[derive(Debug)]
pub enum ActorKind {
    Person { known: bool, uses: Vec<Ref> },
    Program { uses: Vec<Ref> },
    Agent { judged_by: Vec<Ref> },
    Clock,
    Watch { when: Vec<Test> },
}

/// A field, or an asks line.
#[derive(Debug)]
pub struct Field {
    pub line: usize,
    pub name: String,
    pub kind: Kind,
    pub optional: bool,
}

#[derive(Debug)]
pub struct Link {
    pub line: usize,
    pub name: String,
    pub to: String,
    pub count: Count,
}

#[derive(Debug)]
pub struct State {
    pub line: usize,
    pub name: String,
    pub start: bool,
}

#[derive(Debug)]
pub struct Change {
    pub line: usize,
    pub from: String,
    pub to: String,
}

#[derive(Debug)]
pub struct Unique {
    pub line: usize,
    pub members: Vec<String>,
}

#[derive(Debug)]
pub struct Thing {
    pub line: usize,
    pub name: String,
    pub fields: Vec<Field>,
    pub links: Vec<Link>,
    pub states: Vec<State>,
    pub changes: Vec<Change>,
    pub uniques: Vec<Unique>,
    pub always: Vec<Test>,
}

#[derive(Debug)]
pub struct Access {
    pub line: usize,
    pub party: String,
    pub action: Action,
    pub thing: String,
    pub when: Vec<Test>,
}

#[derive(Debug)]
pub struct Flow {
    pub line: usize,
    pub name: String,
    pub starter: Ref,
    pub steps: Vec<Step>,
    pub ends: Vec<Test>,
}

#[derive(Debug)]
pub struct Step {
    pub line: usize,
    pub name: String,
    pub asks: Vec<Field>,
    pub finds: Vec<Ref>,
    pub effects: Vec<Effect>,
    pub each: Vec<Each>,
    pub once: bool,
    pub requires: Vec<Test>,
    pub ensures: Vec<Test>,
}

/// A creates, reads, changes or removes line.
#[derive(Debug)]
pub struct Effect {
    pub line: usize,
    pub action: Action,
    pub thing: String,
    pub members: Vec<String>,
}

/// A creates-each, reads-each, changes-each or removes-each line.
#[derive(Debug)]
pub struct Each {
    pub line: usize,
    pub action: Action,
    pub thing: String,
    pub alias: String,
    pub members: Vec<String>,
    pub wheres: Vec<Test>,
    pub ensures: Vec<Test>,
}

#[derive(Debug)]
pub struct Statement {
    pub line: usize,
    pub name: String,
    /// None for "product".
    pub about: Option<String>,
    pub over: Option<Over>,
}

#[derive(Debug)]
pub struct Over {
    pub line: usize,
    pub list: String,
    pub pass: String,
}

/// A condition, a count or a sum. A condition has no where lines.
#[derive(Debug)]
pub struct Test {
    pub line: usize,
    /// The line as it stands in the package, without its block.
    pub words: String,
    pub left: Left,
    pub compare: Compare,
    pub right: Operand,
    pub wheres: Vec<Test>,
}

#[derive(Debug)]
pub enum Left {
    Path(Path),
    Count { other: bool, thing: String, alias: String },
    Sum { thing: String, alias: String, member: String },
}

/// The first part is a thing, an alias or "asked".
#[derive(Debug, PartialEq, Eq)]
pub struct Path {
    pub first: String,
    pub members: Vec<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Compare {
    Same,
    NotSame,
    Less,
    LessOrSame,
    More,
    MoreOrSame,
}

impl Compare {
    /// One of < <= > >=
    pub fn orders(self) -> bool {
        !matches!(self, Compare::Same | Compare::NotSame)
    }
}

#[derive(Debug)]
pub enum Operand {
    Text(String),
    YesOrNo(bool),
    Nothing,
    Starter,
    Name(String),
    Term(Term),
    Two(Term, Sign, Term),
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Sign {
    Plus,
    Minus,
}

#[derive(Debug)]
pub enum Term {
    Path(Path),
    Before(Path),
    Number(f64),
    /// In seconds.
    Span(f64),
    Now,
    Today,
}

const ACTORS: [&str; 5] = ["person", "program", "agent", "clock", "watch"];
const EFFECTS: [&str; 8] =
    ["creates", "reads", "changes", "removes", "creates-each", "reads-each", "changes-each", "removes-each"];
const PLATFORM_FORMS: [&str; 9] = [
    "website",
    "installable-web-app",
    "native-app",
    "desktop-app",
    "command-line-tool",
    "library",
    "service-with-no-screens",
    "inside-a-host-product",
    "software-on-a-device",
];
const UNITS: [(&str, f64); 4] = [("seconds", 1.0), ("minutes", 60.0), ("hours", 3600.0), ("days", 86400.0)];
const MANY: usize = usize::MAX;

type Line<T> = Result<T, Problem>;

/// Reads the pieces of one line from left to right.
struct Pieces<'a> {
    part: &'a Part,
    at: usize,
}

impl<'a> Pieces<'a> {
    /// Starts after the key word.
    fn of(part: &'a Part) -> Self {
        Pieces { part, at: 1 }
    }

    fn wrong<T>(&self, message: impl Into<String>) -> Line<T> {
        Err(Problem::new(self.part.line, "FORM", message))
    }

    fn next(&mut self) -> Option<&'a Piece> {
        let piece = self.part.pieces.get(self.at);
        self.at += 1;
        piece
    }

    fn peek_word(&self) -> Option<&'a str> {
        match self.part.pieces.get(self.at) {
            Some(Piece::Word(word)) => Some(word),
            _ => None,
        }
    }

    /// The next piece when it is a word that passes the test.
    fn word(&mut self, want: &str, test: impl Fn(&str) -> bool) -> Line<&'a str> {
        let key = self.part.key();
        match self.next() {
            Some(Piece::Word(word)) if test(word) => Ok(word),
            Some(Piece::Word(word)) if want == "a NAME" && is_reserved(word) => {
                self.wrong(format!("\"{word}\" is a reserved word, so it cannot be a NAME"))
            }
            Some(Piece::Word(word)) => self.wrong(format!("in the line \"{key}\", \"{word}\" is not {want}")),
            Some(Piece::Text(_)) => self.wrong(format!("in the line \"{key}\", a TEXT stands where {want} must stand")),
            None => self.wrong(format!("the line \"{key}\" is too short: {want} is missing")),
        }
    }

    fn name(&mut self) -> Line<String> {
        self.word("a NAME", is_name).map(str::to_string)
    }

    fn exact(&mut self, word: &str) -> Line<()> {
        self.word(&format!("the word \"{word}\""), |w| w == word).map(|_| ())
    }

    fn one_of(&mut self, words: &[&str]) -> Line<&'a str> {
        self.word(&format!("one of: {}", words.join(", ")), |w| words.contains(&w))
    }

    fn text(&mut self) -> Line<()> {
        match self.next() {
            Some(Piece::Text(_)) => Ok(()),
            _ => self.wrong(format!("the line \"{}\" needs a TEXT", self.part.key())),
        }
    }

    /// Reads the word when it stands next.
    fn maybe(&mut self, word: &str) -> bool {
        let there = self.peek_word() == Some(word);
        self.at += usize::from(there);
        there
    }

    fn member(&mut self) -> Line<String> {
        self.word("a member", is_member).map(str::to_string)
    }

    /// All the pieces that are left, as members.
    fn members(&mut self, least: usize) -> Line<Vec<String>> {
        let mut out = Vec::new();
        while out.len() < least || self.at < self.part.pieces.len() {
            out.push(self.member()?);
        }
        Ok(out)
    }

    fn end(&self) -> Line<()> {
        if self.at < self.part.pieces.len() {
            return self.wrong(format!("the line \"{}\" has too many pieces", self.part.key()));
        }
        Ok(())
    }

    /// NAME value-kind "optional"?
    fn field(&mut self) -> Line<Field> {
        let line = self.part.line;
        let name = self.name()?;
        let kind = match self.word("a kind of value", |w| w == "one-of" || simple_kind(w).is_some())? {
            "one-of" => Kind::OneOf(self.name()?),
            word => simple_kind(word).unwrap_or(Kind::Text),
        };
        let optional = self.maybe("optional");
        self.end()?;
        Ok(Field { line, name, kind, optional })
    }

    fn path(&mut self) -> Line<Path> {
        let word = self.word("a path", |w| path(w).is_some())?;
        path(word).map_or_else(|| self.wrong("this is not a path"), Ok)
    }

    fn compare(&mut self) -> Line<Compare> {
        Ok(match self.one_of(&["=", "!=", "<", "<=", ">", ">="])? {
            "=" => Compare::Same,
            "!=" => Compare::NotSame,
            "<" => Compare::Less,
            "<=" => Compare::LessOrSame,
            ">" => Compare::More,
            _ => Compare::MoreOrSame,
        })
    }

    fn operand(&mut self) -> Line<Operand> {
        let operand = match self.part.pieces.get(self.at) {
            Some(Piece::Text(text)) => Some(Operand::Text(text.clone())),
            Some(Piece::Word(word)) => match word.as_str() {
                "yes" => Some(Operand::YesOrNo(true)),
                "no" => Some(Operand::YesOrNo(false)),
                "nothing" => Some(Operand::Nothing),
                "starter" => Some(Operand::Starter),
                name if is_name(name) => Some(Operand::Name(name.to_string())),
                _ => None,
            },
            None => None,
        };
        if let Some(operand) = operand {
            self.at += 1;
            return Ok(operand);
        }
        let first = self.term()?;
        let sign = match self.peek_word() {
            Some("+") => Sign::Plus,
            Some("-") => Sign::Minus,
            _ => return Ok(Operand::Term(first)),
        };
        self.at += 1;
        Ok(Operand::Two(first, sign, self.term()?))
    }

    fn term(&mut self) -> Line<Term> {
        if self.maybe("before") {
            return Ok(Term::Before(self.path()?));
        }
        let word = self.word("a value", |w| w == "now" || w == "today" || is_number(w) || path(w).is_some())?;
        Ok(match word {
            "now" => Term::Now,
            "today" => Term::Today,
            number if is_number(number) => {
                let number: f64 = number.parse().unwrap_or(f64::NAN);
                match self.peek_word().and_then(|unit| UNITS.iter().find(|(name, _)| *name == unit)) {
                    Some((_, seconds)) => {
                        self.at += 1;
                        Term::Span(number * seconds)
                    }
                    None => Term::Number(number),
                }
            }
            _ => {
                self.at -= 1;
                Term::Path(self.path()?)
            }
        })
    }
}

fn simple_kind(word: &str) -> Option<Kind> {
    Some(match word {
        "text" => Kind::Text,
        "text-any-case" => Kind::TextAnyCase,
        "number" => Kind::Number,
        "money" => Kind::Money,
        "yes-or-no" => Kind::YesOrNo,
        "date" => Kind::Date,
        "time" => Kind::Time,
        "moment" => Kind::Moment,
        "span" => Kind::Span,
        "file" => Kind::File,
        _ => return None,
    })
}

fn is_member(word: &str) -> bool {
    word == "state" || is_name(word)
}

fn path(word: &str) -> Option<Path> {
    let (first, rest) = word.split_once('.')?;
    let members: Vec<String> = rest.split('.').map(str::to_string).collect();
    let good = members.iter().all(|m| is_member(m)) && (is_name(first) || (first == "asked" && members.len() == 1));
    good.then(|| Path { first: first.to_string(), members })
}

/// Collects the problems, so that one wrong line does not hide the next one.
#[derive(Default)]
struct Reader {
    problems: Vec<Problem>,
}

pub fn read(parts: &[Part]) -> Result<Package, Vec<Problem>> {
    let mut reader = Reader::default();
    let package = reader.package(parts);
    if reader.problems.is_empty() { Ok(package) } else { Err(reader.problems) }
}

fn of_key<'a>(part: &'a Part, key: &'a str) -> impl Iterator<Item = &'a Part> {
    part.block.iter().filter(move |p| p.key() == key)
}

impl Reader {
    fn problem(&mut self, line: usize, message: impl Into<String>) {
        self.problems.push(Problem::new(line, "FORM", message));
    }

    fn keep<T>(&mut self, result: Line<T>) -> Option<T> {
        result.map_err(|problem| self.problems.push(problem)).ok()
    }

    /// The block may hold only these key words, each at least and at most so many times.
    fn block(&mut self, part: &Part, allowed: &[(&str, usize, usize)]) {
        for inner in &part.block {
            if !allowed.iter().any(|(key, ..)| *key == inner.key()) {
                self.problem(
                    inner.line,
                    format!("\"{}\" may not stand in the block of \"{}\"", inner.key(), part.key()),
                );
            }
        }
        for (key, least, most) in allowed {
            if of_key(part, key).count() < *least {
                self.problem(part.line, format!("the block of \"{}\" needs a line \"{key}\"", part.key()));
            }
            if let Some(extra) = of_key(part, key).nth(*most) {
                self.problem(extra.line, format!("the block of \"{}\" has too many lines \"{key}\"", part.key()));
            }
        }
    }

    fn no_block(&mut self, part: &Part) {
        if let Some(inner) = part.block.first() {
            self.problem(inner.line, format!("the line \"{}\" has no block", part.key()));
        }
    }

    /// Lines with no block, all with this key word.
    fn lines<T>(&mut self, part: &Part, key: &str, read: impl Fn(&mut Pieces) -> Line<T>) -> Vec<T> {
        let mut out = Vec::new();
        for inner in of_key(part, key) {
            self.no_block(inner);
            let mut pieces = Pieces::of(inner);
            let value = read(&mut pieces).and_then(|value| pieces.end().map(|()| value));
            out.extend(self.keep(value));
        }
        out
    }

    fn refs(&mut self, part: &Part, key: &str) -> Vec<Ref> {
        self.lines(part, key, |p| Ok(Ref { line: p.part.line, name: p.name()? }))
    }

    /// A line that has a NAME after its key word, and nothing more.
    fn named(&mut self, part: &Part) -> Option<String> {
        let mut pieces = Pieces::of(part);
        let name = pieces.name().and_then(|name| pieces.end().map(|()| name));
        self.keep(name)
    }

    fn tests(&mut self, part: &Part, key: &str) -> Vec<Test> {
        of_key(part, key).filter_map(|line| self.test(line)).collect()
    }

    fn conditions(&mut self, part: &Part, key: &str) -> Vec<Test> {
        self.lines(part, key, |p| {
            let left = Left::Path(p.path()?);
            let (compare, right) = (p.compare()?, p.operand()?);
            Ok(Test { line: p.part.line, words: p.part.to_string(), left, compare, right, wheres: Vec::new() })
        })
    }

    fn test(&mut self, part: &Part) -> Option<Test> {
        let mut pieces = Pieces::of(part);
        let left = Self::left(&mut pieces);
        let left = self.keep(left)?;
        let wheres = if let Left::Path(_) = left {
            self.no_block(part);
            Vec::new()
        } else {
            self.block(part, &[("where", 0, MANY)]);
            self.conditions(part, "where")
        };
        let rest = (|| {
            let both = (pieces.compare()?, pieces.operand()?);
            pieces.end().map(|()| both)
        })();
        let (compare, right) = self.keep(rest)?;
        Some(Test { line: part.line, words: part.to_string(), left, compare, right, wheres })
    }

    fn left(p: &mut Pieces) -> Line<Left> {
        let word = p.peek_word().unwrap_or_default();
        if !["count", "count-other", "sum"].contains(&word) {
            return Ok(Left::Path(p.path()?));
        }
        p.at += 1;
        let thing = p.name()?;
        p.exact("as")?;
        let alias = p.name()?;
        if word != "sum" {
            return Ok(Left::Count { other: word == "count-other", thing, alias });
        }
        p.exact("of")?;
        Ok(Left::Sum { thing, alias, member: p.member()? })
    }

    fn package(&mut self, parts: &[Part]) -> Package {
        let mut package = Package::default();
        let mut ideas = 0;
        for part in parts {
            match part.key() {
                "idea" => {
                    ideas += 1;
                    if ideas > 1 {
                        self.problem(part.line, "a package has exactly one \"idea\"");
                    }
                    self.idea(part);
                }
                "platform" => package.platforms.extend(self.platform(part)),
                "list" => package.lists.extend(self.list(part)),
                "thing" => package.things.extend(self.thing(part)),
                "access" => package.access.extend(self.access(part)),
                "flow" => package.flows.extend(self.flow(part)),
                "statement" => package.statements.extend(self.statement(part)),
                key if ACTORS.contains(&key) => package.actors.extend(self.actor(part)),
                key => self.problem(part.line, format!("\"{key}\" may not stand at level 0")),
            }
        }
        for (there, what) in [
            (ideas > 0, "an \"idea\""),
            (parts.iter().any(|p| ACTORS.contains(&p.key())), "an actor"),
            (parts.iter().any(|p| p.key() == "thing"), "a \"thing\""),
            (parts.iter().any(|p| p.key() == "flow"), "a \"flow\""),
        ] {
            if !there {
                self.problem(1, format!("a package needs {what}"));
            }
        }
        package
    }

    fn idea(&mut self, part: &Part) {
        let mut pieces = Pieces::of(part);
        let line = pieces.text().and_then(|()| pieces.end());
        self.keep(line);
        self.block(part, &[("who", 0, 1), ("outcome", 0, 1), ("will-not-do", 0, MANY)]);
        for key in ["who", "outcome", "will-not-do"] {
            self.lines(part, key, |p| p.text());
        }
    }

    fn platform(&mut self, part: &Part) -> Option<Ref> {
        self.block(part, &[("form", 1, 1)]);
        self.lines(part, "form", |p| p.one_of(&PLATFORM_FORMS).map(|_| ()));
        Some(Ref { line: part.line, name: self.named(part)? })
    }

    fn list(&mut self, part: &Part) -> Option<List> {
        self.block(part, &[("item", 1, MANY)]);
        let items = self.lines(part, "item", |p| {
            let name = p.name()?;
            let has_text = p.at < p.part.pieces.len();
            if has_text {
                p.text()?;
            }
            Ok(Item { line: p.part.line, name, has_text })
        });
        Some(List { line: part.line, name: self.named(part)?, items })
    }

    fn actor(&mut self, part: &Part) -> Option<Actor> {
        let kind = match part.key() {
            "person" => {
                self.block(part, &[("identity", 1, 1), ("uses", 1, MANY)]);
                let known = self.lines(part, "identity", |p| Ok(p.one_of(&["known", "not-known"])? == "known"));
                ActorKind::Person { known: known == [true], uses: self.refs(part, "uses") }
            }
            "program" => {
                self.block(part, &[("uses", 1, MANY)]);
                ActorKind::Program { uses: self.refs(part, "uses") }
            }
            "agent" => {
                self.block(part, &[("judged-by", 1, MANY)]);
                ActorKind::Agent { judged_by: self.refs(part, "judged-by") }
            }
            "clock" => {
                self.block(part, &[("at", 1, 1)]);
                self.lines(part, "at", |p| {
                    p.word("a TIME", is_time)?;
                    p.word("a ZONE", is_zone).map(|_| ())
                });
                ActorKind::Clock
            }
            _ => {
                self.block(part, &[("when", 1, MANY)]);
                ActorKind::Watch { when: self.tests(part, "when") }
            }
        };
        Some(Actor { line: part.line, name: self.named(part)?, kind })
    }

    fn thing(&mut self, part: &Part) -> Option<Thing> {
        let keys = ["field", "link", "state", "change", "unique", "always"];
        self.block(part, &keys.map(|key| (key, 0, MANY)));
        Some(Thing {
            line: part.line,
            fields: self.lines(part, "field", |p| p.field()),
            links: self.lines(part, "link", |p| {
                let name = p.name()?;
                p.exact("to")?;
                let to = p.name()?;
                let count = match p.one_of(&["one", "one-or-none", "many"])? {
                    "one" => Count::One,
                    "many" => Count::Many,
                    _ => Count::OneOrNone,
                };
                Ok(Link { line: p.part.line, name, to, count })
            }),
            states: self
                .lines(part, "state", |p| Ok(State { line: p.part.line, name: p.name()?, start: p.maybe("start") })),
            changes: self.lines(part, "change", |p| {
                let from = p.name()?;
                p.exact("to")?;
                Ok(Change { line: p.part.line, from, to: p.name()? })
            }),
            uniques: self.lines(part, "unique", |p| Ok(Unique { line: p.part.line, members: p.members(1)? })),
            always: self.tests(part, "always"),
            name: self.named(part)?,
        })
    }

    fn access(&mut self, part: &Part) -> Option<Access> {
        self.block(part, &[("when", 0, MANY)]);
        let when = self.tests(part, "when");
        let mut p = Pieces::of(part);
        let line = (|| {
            let party = p.name()?;
            let action = action(p.one_of(&["creates", "reads", "changes", "removes"])?);
            let thing = p.name()?;
            p.end().map(|()| (party, action, thing))
        })();
        let (party, action, thing) = self.keep(line)?;
        Some(Access { line: part.line, party, action, thing, when })
    }

    fn flow(&mut self, part: &Part) -> Option<Flow> {
        self.block(part, &[("starter", 1, 1), ("step", 1, MANY), ("end", 1, MANY)]);
        let starter = self.refs(part, "starter").pop();
        let steps = of_key(part, "step").filter_map(|step| self.step(step)).collect();
        let mut ends = Vec::new();
        for end in of_key(part, "end") {
            if end.pieces.get(1) == Some(&Piece::Word("done".into())) {
                self.no_block(end);
                if end.pieces.len() > 2 {
                    self.problem(end.line, "the line \"end\" has too many pieces");
                }
                if of_key(part, "end").count() > 1 {
                    self.problem(end.line, "\"end done\" stands with another end line");
                }
            } else {
                ends.extend(self.test(end));
            }
        }
        Some(Flow { line: part.line, name: self.named(part)?, starter: starter?, steps, ends })
    }

    fn step(&mut self, part: &Part) -> Option<Step> {
        let mut allowed =
            vec![("asks", 0, MANY), ("finds", 0, MANY), ("once", 0, 1), ("requires", 0, MANY), ("ensures", 0, MANY)];
        allowed.extend(EFFECTS.map(|key| (key, 0, MANY)));
        self.block(part, &allowed);
        let (mut effects, mut each) = (Vec::new(), Vec::new());
        let mut any = false;
        for inner in part.block.iter().filter(|p| EFFECTS.contains(&p.key())) {
            any = true;
            match inner.key().strip_suffix("-each") {
                Some(word) => each.extend(self.each(inner, action(word))),
                None => effects.extend(self.effect(inner, action(inner.key()))),
            }
        }
        if !any {
            self.problem(part.line, "a step needs one or more effects, such as \"creates\" or \"reads\"");
        }
        Some(Step {
            line: part.line,
            asks: self.lines(part, "asks", |p| p.field()),
            finds: self.refs(part, "finds"),
            once: !self.lines(part, "once", |_| Ok(())).is_empty(),
            requires: self.tests(part, "requires"),
            ensures: self.tests(part, "ensures"),
            effects,
            each,
            name: self.named(part)?,
        })
    }

    fn effect(&mut self, part: &Part, action: Action) -> Option<Effect> {
        self.no_block(part);
        let mut p = Pieces::of(part);
        let line = (|| {
            let thing = p.name()?;
            Ok(Effect { line: part.line, action, thing, members: effect_members(&mut p, action)? })
        })();
        self.keep(line)
    }

    fn each(&mut self, part: &Part, action: Action) -> Option<Each> {
        match action {
            Action::Creates => self.block(part, &[("ensures", 0, MANY)]),
            Action::Changes => self.block(part, &[("where", 0, MANY), ("ensures", 0, MANY)]),
            Action::Reads | Action::Removes => self.block(part, &[("where", 0, MANY)]),
        }
        let wheres = self.conditions(part, "where");
        let ensures = self.tests(part, "ensures");
        let mut p = Pieces::of(part);
        let line = (|| {
            let thing = p.name()?;
            p.exact("as")?;
            let alias = p.name()?;
            Ok((thing, alias, effect_members(&mut p, action)?))
        })();
        let (thing, alias, members) = self.keep(line)?;
        Some(Each { line: part.line, action, thing, alias, members, wheres, ensures })
    }

    fn statement(&mut self, part: &Part) -> Option<Statement> {
        self.block(
            part,
            &[("given", 1, 1), ("over", 0, 1), ("do", 1, 1), ("refuted-when", 1, 1), ("checked-by", 1, 1)],
        );
        for key in ["given", "do", "refuted-when"] {
            self.lines(part, key, |p| p.text());
        }
        self.lines(part, "checked-by", |p| p.one_of(&["verifier", "build"]).map(|_| ()));
        let over = self.lines(part, "over", |p| {
            let list = p.name()?;
            p.exact("pass")?;
            let pass = p.word("a NUMBER", is_number)?.to_string();
            Ok(Over { line: p.part.line, list, pass })
        });
        let mut p = Pieces::of(part);
        let line = (|| {
            let name = p.name()?;
            p.exact("about")?;
            let about = p.word("a NAME or \"product\"", |w| w == "product" || is_name(w))?;
            p.end().map(|()| (name, (about != "product").then(|| about.to_string())))
        })();
        let (name, about) = self.keep(line)?;
        Some(Statement { line: part.line, name, about, over: over.into_iter().next() })
    }
}

/// The members of an effect line, up to the end of the line.
fn effect_members(p: &mut Pieces, action: Action) -> Line<Vec<String>> {
    match action {
        Action::Changes => p.members(1),
        Action::Reads => p.members(0),
        Action::Creates | Action::Removes => p.end().map(|()| Vec::new()),
    }
}

/// For one of the four action words.
fn action(word: &str) -> Action {
    match word {
        "creates" => Action::Creates,
        "reads" => Action::Reads,
        "changes" => Action::Changes,
        _ => Action::Removes,
    }
}
