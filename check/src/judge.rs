//! meaning.txt: is a change of the store a step that the package allows? The numbers M2, M10 ... are the ones there.
//! Nothing here knows any product.

use std::collections::{BTreeMap, BTreeSet};

use crate::form::*;
use crate::json::Json;

#[derive(Debug, Clone, PartialEq)]
pub enum Value {
    Nothing,
    /// A text, an item, a state, "yes" or "no", a date, a time, or the id of an instance or an individual.
    Text(String),
    /// A number, money, a moment or a span, the last two in seconds.
    Number(f64),
    Many(BTreeSet<String>),
}

pub type Holds = BTreeMap<String, Value>;
/// For each thing: the id of each instance, and what it holds.
pub type Store = BTreeMap<String, BTreeMap<String, Holds>>;
/// A thing or an alias: its thing, and the id that it stands for.
pub type Bind = BTreeMap<String, (String, String)>;

/// Everything that a step is read against.
#[derive(Clone)]
pub struct Move<'a> {
    pub before: &'a Store,
    pub after: &'a Store,
    pub bind: Bind,
    pub asked: &'a BTreeMap<String, Value>,
    /// The individual that asks. None for a person who is not known, a clock and a watch.
    pub who: Option<&'a str>,
    pub now: f64,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
pub enum Claim {
    Before,
    After,
    End,
    Unique,
    Always,
}

pub type Fault = (Claim, String);

pub struct Judge<'a> {
    pub package: &'a Package,
}

/// The date of a moment, in UTC, as year-month-day.
pub fn date_of(seconds: f64) -> String {
    let days = (seconds / 86400.0).floor() as i64 + 719_468;
    let era = days.div_euclid(146_097);
    let day = days.rem_euclid(146_097);
    let year = (day - day / 1460 + day / 36524 - day / 146_096) / 365;
    let rest = day - (365 * year + year / 4 - year / 100);
    let month = (5 * rest + 2) / 153;
    let (d, m) = (rest - (153 * month + 2) / 5 + 1, if month < 10 { month + 3 } else { month - 9 });
    format!("{:04}-{m:02}-{d:02}", year + era * 400 + i64::from(m <= 2))
}

/// The first moment of a date, in UTC.
pub fn moment_of(date: &str) -> Option<f64> {
    let mut parts = date.splitn(3, '-').map(|p| p.parse::<i64>().ok());
    let (mut y, m, d) = (parts.next()??, parts.next()??, parts.next()??);
    y -= i64::from(m <= 2);
    let (era, year) = (y.div_euclid(400), y.rem_euclid(400));
    let day = (153 * (if m > 2 { m - 3 } else { m + 9 }) + 2) / 5 + d - 1;
    let days = era * 146_097 + year * 365 + year / 4 - year / 100 + day - 719_468;
    Some(days as f64 * 86400.0)
}

impl Value {
    pub fn read(kind: Option<&Kind>, count: Option<Count>, json: &Json) -> Result<Value, String> {
        let number = matches!(kind, Some(Kind::Number | Kind::Money | Kind::Moment | Kind::Span));
        Ok(match json {
            Json::List(list) if count == Some(Count::Many) => {
                Value::Many(list.iter().filter_map(|j| j.text().map(str::to_string)).collect())
            }
            Json::Null => Value::Nothing,
            Json::Bool(yes) if kind == Some(&Kind::YesOrNo) => Value::Text(if *yes { "yes" } else { "no" }.into()),
            Json::Number(n) if number => Value::Number(*n),
            Json::Text(t) if number => Value::Number(t.parse().map_err(|_| format!("{json} is not a number"))?),
            Json::Text(t) => Value::Text(t.clone()),
            other => return Err(format!("{other} does not fit its kind")),
        })
    }

    pub fn json(&self) -> Json {
        match self {
            Value::Nothing => Json::Null,
            Value::Text(text) => Json::Text(text.clone()),
            Value::Number(number) => Json::Number(*number),
            Value::Many(ids) => Json::List(ids.iter().map(|id| Json::Text(id.clone())).collect()),
        }
    }
}

fn number(value: &Value) -> Option<f64> {
    if let Value::Number(n) = value { Some(*n) } else { None }
}

fn compare(left: &Value, how: Compare, right: &Value) -> bool {
    let same = match (left, right) {
        (Value::Number(a), Value::Number(b)) => (a - b).abs() < 1e-9 * a.abs().max(1.0),
        _ => left == right,
    };
    let order = match (left, right) {
        (Value::Number(a), Value::Number(b)) => a.partial_cmp(b),
        // Dates and times: the text form has the same order.
        (Value::Text(a), Value::Text(b)) => Some(a.cmp(b)),
        _ => None,
    };
    match how {
        Compare::Same => same,
        Compare::NotSame => !same,
        Compare::Less => !same && order.is_some_and(|o| o.is_lt()),
        Compare::LessOrSame => order.is_some_and(|o| o.is_lt() || same),
        Compare::More => !same && order.is_some_and(|o| o.is_gt()),
        Compare::MoreOrSame => order.is_some_and(|o| o.is_gt() || same),
    }
}

pub fn members(thing: &Thing) -> impl Iterator<Item = &str> {
    let fields = thing.fields.iter().map(|f| f.name.as_str()).chain(thing.links.iter().map(|l| l.name.as_str()));
    fields.chain((!thing.states.is_empty()).then_some("state"))
}

impl<'a> Judge<'a> {
    pub fn thing(&self, name: &str) -> Option<&'a Thing> {
        self.package.things.iter().find(|t| t.name == name)
    }

    /// The party that starts a flow. None for a clock and a watch.
    pub fn party(&self, flow: &'a Flow) -> Option<&'a str> {
        let actor = self.package.actors.iter().find(|a| a.name == flow.starter.name)?;
        (!matches!(actor.kind, ActorKind::Clock | ActorKind::Watch { .. })).then_some(&actor.name)
    }

    // -- Conditions (M6). None: an instance is not in the store, so the condition is false. --------

    fn path(&self, path: &Path, m: &Move, store: &Store) -> Option<(Value, bool)> {
        if path.first == "asked" {
            return Some((m.asked.get(&path.members[0]).cloned().unwrap_or(Value::Nothing), false));
        }
        let (mut thing, mut id) = m.bind.get(&path.first)?.clone();
        for (index, member) in path.members.iter().enumerate() {
            let value = store.get(&thing)?.get(&id)?.get(member).cloned().unwrap_or(Value::Nothing);
            let shape = self.thing(&thing)?;
            if index + 1 == path.members.len() {
                let any_case = shape.fields.iter().any(|f| f.name == *member && f.kind == Kind::TextAnyCase);
                return Some((value, any_case));
            }
            let Value::Text(next) = value else { return Some((Value::Nothing, false)) };
            thing.clone_from(&shape.links.iter().find(|l| l.name == *member)?.to);
            id = next;
        }
        None
    }

    fn term(&self, term: &Term, m: &Move, store: &Store) -> Option<(Value, bool)> {
        Some(match term {
            Term::Path(path) => return self.path(path, m, store),
            Term::Before(path) => return self.path(path, m, m.before),
            Term::Number(n) | Term::Span(n) => (Value::Number(*n), false),
            Term::Now => (Value::Number(m.now), false),
            Term::Today => (Value::Text(date_of(m.now)), false),
        })
    }

    fn operand(&self, operand: &Operand, m: &Move, store: &Store) -> Option<(Value, bool)> {
        let text = |t: &str| Some((Value::Text(t.to_string()), false));
        match operand {
            Operand::Text(t) => text(t),
            Operand::YesOrNo(yes) => text(if *yes { "yes" } else { "no" }),
            Operand::Nothing => Some((Value::Nothing, false)),
            Operand::Starter => Some((m.who.map_or(Value::Nothing, |w| Value::Text(w.into())), false)),
            Operand::Name(name) => match m.bind.get(name) {
                Some((thing, id)) => store.get(thing)?.get(id).and_then(|_| text(id)),
                None => text(name),
            },
            Operand::Term(term) => self.term(term, m, store),
            Operand::Two(one, sign, two) => {
                let (one, two) = (self.term(one, m, store)?.0, self.term(two, m, store)?.0);
                let sign = if *sign == Sign::Plus { 1.0 } else { -1.0 };
                let sum = match (&one, number(&two)) {
                    (Value::Number(a), Some(b)) => Value::Number(a + sign * b),
                    (Value::Text(date), Some(span)) => moment_of(date).map_or(Value::Nothing, |at| {
                        Value::Text(date_of(at + sign * (span / 86400.0).trunc() * 86400.0))
                    }),
                    _ => Value::Nothing,
                };
                Some((sum, false))
            }
        }
    }

    pub fn test(&self, test: &Test, m: &Move, store: &Store) -> bool {
        let hits = |thing: &str, alias: &str, but: Option<&String>| -> Vec<&Holds> {
            let all = store.get(thing).into_iter().flatten();
            all.filter(|(id, _)| Some(*id) != but && self.all(&test.wheres, &with(m, alias, thing, id), store))
                .map(|(_, holds)| holds)
                .collect()
        };
        let left = match &test.left {
            Left::Path(path) => self.path(path, m, store),
            Left::Count { other, thing, alias } => {
                let own = other.then(|| m.bind.get(thing).map(|(_, id)| id)).flatten();
                Some((Value::Number(hits(thing, alias, own).len() as f64), false))
            }
            Left::Sum { thing, alias, member } => {
                let sum = hits(thing, alias, None).iter().filter_map(|h| h.get(member).and_then(number)).sum();
                Some((Value::Number(sum), false))
            }
        };
        let (Some((left, any)), Some((right, any_too))) = (left, self.operand(&test.right, m, store)) else {
            return false;
        };
        match (&left, &right) {
            (Value::Text(a), Value::Text(b)) if any || any_too => {
                compare(&Value::Text(a.to_lowercase()), test.compare, &Value::Text(b.to_lowercase()))
            }
            _ => compare(&left, test.compare, &right),
        }
    }

    fn all(&self, tests: &[Test], m: &Move, store: &Store) -> bool {
        tests.iter().all(|t| self.test(t, m, store))
    }

    fn access(&self, party: &str, action: Action, thing: &str, id: &str, m: &Move, store: &Store) -> bool {
        let m = with(m, thing, thing, id);
        self.package
            .access
            .iter()
            .any(|a| a.party == party && a.action == action && a.thing == thing && self.all(&a.when, &m, store))
    }

    /// The instances of a reads-each, changes-each or removes-each line (M9).
    pub fn covered(&self, each: &Each, step: &Step, m: &Move) -> Vec<String> {
        let own = step.effects.iter().any(|e| {
            e.thing == each.thing
                && each.action != Action::Reads
                && matches!(e.action, Action::Changes | Action::Removes)
        });
        let own = own.then(|| m.bind.get(&each.thing).map(|(_, id)| id)).flatten();
        let all = m.before.get(&each.thing).into_iter().flat_map(|all| all.keys());
        all.filter(|id| Some(*id) != own && self.all(&each.wheres, &with(m, &each.alias, &each.thing, id), m.before))
            .cloned()
            .collect()
    }

    /// The things that a step names and does not create.
    pub fn picks(step: &'a Step) -> Vec<&'a str> {
        let made: Vec<&str> = step.effects.iter().filter(|e| e.action == Action::Creates).map(|e| &*e.thing).collect();
        let named = step.effects.iter().map(|e| e.thing.as_str()).chain(step.finds.iter().map(|f| f.name.as_str()));
        let mut picks: Vec<&str> = named.filter(|t| !made.contains(t)).collect();
        picks.sort_unstable();
        picks.dedup();
        picks
    }

    /// M10, without the platform and "once".
    pub fn before(&self, step: &Step, party: Option<&str>, m: &Move) -> Vec<Fault> {
        let mut faults = Vec::new();
        let mut fail = |text: String| faults.push((Claim::Before, text));
        for thing in Judge::picks(step) {
            let there =
                m.bind.get(thing).is_some_and(|(_, id)| m.before.get(thing).is_some_and(|all| all.contains_key(id)));
            if !there {
                fail(format!("M10a the {thing} is not in the store"));
            }
        }
        for test in step.requires.iter().filter(|t| !self.test(t, m, m.before)) {
            fail(format!("M10b {}", test.words));
        }
        let mut twice = BTreeSet::new();
        for each in step.each.iter().filter(|e| matches!(e.action, Action::Changes | Action::Removes)) {
            for id in self.covered(each, step, m) {
                if !twice.insert((&each.thing, id)) {
                    fail(format!("M10e two lines of the step cover the same {}", each.thing));
                }
            }
        }
        let Some(party) = party else { return faults };
        let no = |action: Action, thing: &str| format!("M10c no access: {party} {} {thing}", action.word());
        for e in step.effects.iter().filter(|e| e.action != Action::Creates) {
            if let Some((_, id)) = m.bind.get(&e.thing)
                && !self.access(party, e.action, &e.thing, id, m, m.before)
            {
                fail(no(e.action, &e.thing));
            }
        }
        for e in step.each.iter().filter(|e| e.action != Action::Creates) {
            if self.covered(e, step, m).iter().any(|id| !self.access(party, e.action, &e.thing, id, m, m.before)) {
                fail(no(e.action, &e.thing));
            }
        }
        faults
    }

    /// M11, without the marks of "once". Read it only when M10a is true.
    pub fn after(&self, step: &Step, ends: &[Test], party: Option<&str>, m: &Move) -> Vec<Fault> {
        let mut best: Option<Vec<Fault>> = None;
        // Which new instance is the one of a creates line? Only a creates-each line of the same thing leaves a choice.
        let created: Vec<&str> =
            step.effects.iter().filter(|e| e.action == Action::Creates).map(|e| e.thing.as_str()).collect();
        let mut choices = vec![m.clone()];
        for thing in &created {
            let new: Vec<&String> = ids(m.after, thing).filter(|id| !has(m.before, thing, id)).collect();
            let each = step.each.iter().any(|e| e.action == Action::Creates && e.thing == *thing);
            if new.is_empty() || (new.len() > 1 && !each) {
                return vec![(Claim::After, format!("M11 creates {thing}: {} new in the store", new.len()))];
            }
            choices = choices
                .iter()
                .flat_map(|c| new.iter().map(|id| with(c, thing, thing, id)).collect::<Vec<_>>())
                .take(500)
                .collect();
        }
        for choice in &choices {
            let faults = self.after_one(step, ends, party, choice, &created);
            if best.as_ref().is_none_or(|b| faults.len() < b.len()) {
                best = Some(faults);
            }
        }
        best.unwrap_or_default()
    }

    fn after_one(&self, step: &Step, ends: &[Test], party: Option<&str>, m: &Move, created: &[&str]) -> Vec<Fault> {
        let mut faults: Vec<Fault> = Vec::new();
        let mut fail = |text: String| {
            let fault = (Claim::After, text);
            if !faults.contains(&fault) {
                faults.push(fault);
            }
        };
        let mut made: BTreeSet<(&str, String)> = created.iter().map(|t| (*t, m.bind[*t].1.clone())).collect();
        let mut may_go: BTreeSet<(&str, String)> = BTreeSet::new();
        let mut may_change: BTreeSet<(&str, String, &str)> = BTreeSet::new();
        let mut each_ensures: Vec<(&Each, String)> = Vec::new();
        for e in &step.effects {
            let Some((_, id)) = m.bind.get(&e.thing) else { continue };
            match e.action {
                Action::Changes => may_change.extend(e.members.iter().map(|x| (&*e.thing, id.clone(), x.as_str()))),
                Action::Removes => _ = may_go.insert((&e.thing, id.clone())),
                _ => {}
            }
        }
        for e in &step.each {
            let covered = match e.action {
                Action::Creates => ids(m.after, &e.thing)
                    .filter(|id| !has(m.before, &e.thing, id) && !made.contains(&(&*e.thing, (*id).clone())))
                    .cloned()
                    .collect(),
                _ => self.covered(e, step, m),
            };
            for id in covered {
                match e.action {
                    Action::Creates => _ = made.insert((&e.thing, id.clone())),
                    Action::Changes => may_change.extend(e.members.iter().map(|x| (&*e.thing, id.clone(), x.as_str()))),
                    Action::Removes => _ = may_go.insert((&e.thing, id.clone())),
                    Action::Reads => continue,
                }
                each_ensures.push((e, id));
            }
        }
        for thing in &self.package.things {
            let name = thing.name.as_str();
            for id in ids(m.before, name).filter(|id| !has(m.after, name, id)) {
                if !may_go.contains(&(name, id.clone())) {
                    fail(format!("M11 frame: a {name} went away, and the step does not remove it"));
                }
            }
            for id in ids(m.after, name) {
                let now = &m.after[name][id];
                let Some(was) = m.before.get(name).and_then(|all| all.get(id)) else {
                    if !made.contains(&(name, id.clone())) {
                        fail(format!("M11 frame: a new {name}, and the step does not create it"));
                        continue;
                    }
                    if let Some(start) = thing.states.iter().find(|s| s.start)
                        && now.get("state") != Some(&Value::Text(start.name.clone()))
                    {
                        fail(format!("M11 creates: the new {name} is not in its start state"));
                    }
                    if party.is_some_and(|p| !self.access(p, Action::Creates, name, id, m, m.after)) {
                        fail(format!("M11 no access: {} creates {name}", party.unwrap_or_default()));
                    }
                    continue;
                };
                if may_go.contains(&(name, id.clone())) {
                    fail(format!("M11 removes: the {name} is still in the store"));
                }
                for member in members(thing).filter(|x| was.get(*x) != now.get(*x)) {
                    if !may_change.contains(&(name, id.clone(), member)) {
                        fail(format!("M11 frame: {name}.{member} changed, and the step does not list it"));
                    } else if member == "state" {
                        let is = |value: Option<&Value>, state: &str| value == Some(&Value::Text(state.into()));
                        if !thing.changes.iter().any(|c| is(was.get(member), &c.from) && is(now.get(member), &c.to)) {
                            fail(format!("M11 the thing {name} has no such change of state"));
                        }
                    }
                }
            }
        }
        for test in step.ensures.iter().filter(|t| !self.test(t, m, m.after)) {
            fail(format!("M11 {}", test.words));
        }
        for (each, id) in &each_ensures {
            let m = with(m, &each.alias, &each.thing, id);
            for test in each.ensures.iter().filter(|t| !self.test(t, &m, m.after)) {
                fail(format!("M11 {}-each {}: {}", each.action.word(), each.thing, test.words));
            }
        }
        for test in ends.iter().filter(|t| !self.test(t, m, m.after)) {
            faults.push((Claim::End, test.words.clone()));
        }
        faults
    }

    /// M2, and the unique and always lines: true in every store.
    pub fn store(&self, store: &Store, now: f64) -> Vec<Fault> {
        let mut faults = Vec::new();
        let asked = BTreeMap::new();
        for thing in &self.package.things {
            let name = &thing.name;
            for link in thing.links.iter().filter(|l| self.thing(&l.to).is_some()) {
                let lost = |id: &String| !has(store, &link.to, id);
                if store[name].values().any(|h| match h.get(&link.name) {
                    Some(Value::Text(id)) => lost(id),
                    Some(Value::Many(all)) => all.iter().any(lost),
                    _ => false,
                }) {
                    faults.push((
                        Claim::After,
                        format!("M2 {name}.{} holds a {} that is not in the store", link.name, link.to),
                    ));
                }
            }
            for unique in &thing.uniques {
                let mut seen = BTreeSet::new();
                for holds in store[name].values() {
                    let key: Vec<String> = unique.members.iter().map(|x| self.key(thing, x, holds)).collect();
                    if !key.contains(&String::new()) && !seen.insert(key) {
                        faults.push((Claim::Unique, format!("{name}: unique {}", unique.members.join(" "))));
                    }
                }
            }
            for (id, test) in store[name].keys().flat_map(|id| thing.always.iter().map(move |t| (id, t))) {
                let bind = Bind::from([(name.clone(), (name.clone(), id.clone()))]);
                let m = Move { before: store, after: store, bind, asked: &asked, who: None, now };
                if !self.test(test, &m, store) {
                    faults.push((Claim::Always, format!("{name}: {}", test.words)));
                }
            }
        }
        faults.sort();
        faults.dedup();
        faults
    }

    /// A value as a text that is the same for the same value. Empty for nothing.
    pub fn key(&self, thing: &Thing, member: &str, holds: &Holds) -> String {
        let any = thing.fields.iter().any(|f| f.name == member && f.kind == Kind::TextAnyCase);
        match holds.get(member) {
            None | Some(Value::Nothing) => String::new(),
            Some(Value::Text(t)) if any => format!("={}", t.to_lowercase()),
            Some(value) => format!("={}", value.json()),
        }
    }

    /// M12: the members of this instance that some step may give to this party. The second part says why not.
    pub fn may_give(&self, party: &str, thing: &str, id: &str, m: &Move) -> (BTreeSet<String>, Option<String>) {
        let mut allowed = BTreeSet::new();
        let mut why = None;
        let everything = || self.thing(thing).into_iter().flat_map(members).map(str::to_string);
        for flow in self.package.flows.iter().filter(|f| f.starter.name == party) {
            for step in &flow.steps {
                let one = step.effects.iter().filter(|e| e.action == Action::Reads && e.thing == thing);
                let each = step.each.iter().filter(|e| e.action == Action::Reads && e.thing == thing);
                let lines = one.map(|e| (None, &e.members)).chain(each.map(|e| (Some(e), &e.members)));
                for (each, listed) in lines {
                    let start = if each.is_none() { with(m, thing, thing, id) } else { m.clone() };
                    let reason = self.first(step, &start, |m| {
                        if let Some(each) = each
                            && !self.covered(each, step, m).iter().any(|x| x == id)
                        {
                            return vec![(Claim::Before, "its where lines leave this one out".into())];
                        }
                        self.before(step, Some(party), m)
                    });
                    match reason.first() {
                        None if listed.is_empty() => allowed.extend(everything()),
                        None => allowed.extend(listed.iter().cloned()),
                        Some((_, text)) => _ = why.get_or_insert(format!("{}.{}: {text}", flow.name, step.name)),
                    }
                }
            }
        }
        (allowed, why)
    }

    /// Tries the picks that are open, until one has no fault. Gives the shortest list of faults.
    pub fn first(&self, step: &Step, m: &Move, judge: impl Fn(&Move) -> Vec<Fault>) -> Vec<Fault> {
        let mut choices = vec![m.clone()];
        for thing in Judge::picks(step) {
            if m.bind.contains_key(thing) {
                continue;
            }
            // An instance that this step changes or removes must show a difference, when there is one.
            let differs = |id: &&String| m.after[thing].get(*id) != m.before[thing].get(*id);
            let mut open: Vec<&String> = ids(m.before, thing).filter(differs).collect();
            if open.is_empty() || !step.effects.iter().any(|e| e.thing == thing && e.action != Action::Reads) {
                open = ids(m.before, thing).collect();
            }
            choices = choices
                .iter()
                .flat_map(|c| open.iter().map(|id| with(c, thing, thing, id)).collect::<Vec<_>>())
                .take(2000)
                .collect();
        }
        let mut best = vec![(Claim::Before, "M10a a thing that the step names is not in the store".to_string())];
        let mut any = false;
        for choice in &choices {
            let faults = judge(choice);
            if faults.is_empty() {
                return faults;
            }
            if !any || faults.len() < best.len() {
                (any, best) = (true, faults);
            }
        }
        best
    }
}

fn ids<'s>(store: &'s Store, thing: &str) -> impl Iterator<Item = &'s String> + use<'s> {
    store.get(thing).into_iter().flat_map(|all| all.keys())
}

fn has(store: &Store, thing: &str, id: &str) -> bool {
    store.get(thing).is_some_and(|all| all.contains_key(id))
}

pub fn with<'m>(m: &Move<'m>, name: &str, thing: &str, id: &str) -> Move<'m> {
    let mut m = m.clone();
    m.bind.insert(name.to_string(), (thing.to_string(), id.to_string()));
    m
}
