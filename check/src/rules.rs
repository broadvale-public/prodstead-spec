//! rules.txt: R1 to R26, on a package that has the right form.

use std::collections::{HashMap, HashSet};

use crate::Problem;
use crate::form::*;
use crate::text::is_whole_number;

/// What a path leads to.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Type<'a> {
    Value(&'a Kind),
    /// A state of this thing.
    State(&'a str),
    /// A link to this thing or party, with count "one" or "one-or-none".
    Link(&'a str),
    /// A link with count "many". It stands in no test.
    Many,
}

/// Where a test stands: which words and names it may use.
#[derive(Clone, Default)]
struct Place<'a> {
    /// An alias, and its thing.
    aliases: Vec<(&'a str, &'a str)>,
    asks: &'a [Field],
    /// The actor that "starter" would mean.
    starter: Option<&'a str>,
    now: bool,
    /// In an ensures line: what may stand after "before".
    before: Option<Before<'a>>,
}

#[derive(Clone)]
struct Before<'a> {
    created: HashSet<&'a str>,
    changes_each: Option<&'a str>,
}

impl<'a> Place<'a> {
    fn alias(&self, name: &str) -> Option<&'a str> {
        self.aliases.iter().rev().find(|(alias, _)| *alias == name).map(|(_, thing)| *thing)
    }

    fn with(&self, alias: &'a str, thing: &'a str) -> Self {
        let mut place = self.clone();
        place.aliases.push((alias, thing));
        place
    }
}

struct Rules<'a> {
    package: &'a Package,
    /// The NAMES of R1.
    names: HashSet<&'a str>,
    /// The thing of each watch (R5).
    watched: HashMap<&'a str, &'a str>,
    problems: Vec<Problem>,
}

pub fn check(package: &Package) -> Vec<Problem> {
    let mut rules = Rules { package, names: HashSet::new(), watched: HashMap::new(), problems: Vec::new() };
    rules.names();
    rules.lists();
    package.things.iter().for_each(|thing| rules.thing(thing));
    package.actors.iter().for_each(|actor| rules.actor(actor));
    package.access.iter().for_each(|access| rules.access(access));
    package.flows.iter().for_each(|flow| rules.flow(flow));
    package.statements.iter().for_each(|statement| rules.statement(statement));
    rules.problems
}

fn twice<T: PartialEq>(all: &[T], one: &T) -> bool {
    all.iter().filter(|x| *x == one).count() > 1
}

impl<'a> Rules<'a> {
    fn fail(&mut self, line: usize, code: &'static str, message: impl Into<String>) {
        self.problems.push(Problem::new(line, code, message));
    }

    // -- Finding parts ---------------------------------------------------------------------------

    fn find_thing(&self, name: &str) -> Option<&'a Thing> {
        self.package.things.iter().find(|t| t.name == name)
    }

    fn find_actor(&self, name: &str) -> Option<&'a Actor> {
        self.package.actors.iter().find(|a| a.name == name)
    }

    fn find_list(&self, name: &str) -> Option<&'a List> {
        self.package.lists.iter().find(|l| l.name == name)
    }

    fn is_party(&self, name: &str) -> bool {
        self.find_actor(name).is_some_and(|a| !matches!(a.kind, ActorKind::Clock | ActorKind::Watch { .. }))
    }

    fn is_known_party(&self, name: &str) -> bool {
        self.is_party(name)
            && !self.find_actor(name).is_some_and(|a| matches!(a.kind, ActorKind::Person { known: false, .. }))
    }

    /// A member of a thing, and if it can hold nothing.
    fn member(&self, thing: &str, member: &str) -> Option<(Type<'a>, bool)> {
        let thing = self.find_thing(thing)?;
        if member == "state" {
            return (!thing.states.is_empty()).then_some((Type::State(&thing.name), false));
        }
        if let Some(field) = thing.fields.iter().find(|f| f.name == member) {
            return Some((Type::Value(&field.kind), field.optional));
        }
        let link = thing.links.iter().find(|l| l.name == member)?;
        Some(match link.count {
            Count::Many => (Type::Many, false),
            count => (Type::Link(&link.to), count == Count::OneOrNone),
        })
    }

    /// R3 and R10 for a path.
    fn path(&self, line: usize, path: &Path, place: &Place<'a>) -> Result<(Type<'a>, bool), Problem> {
        let wrong = |code, message| Err(Problem::new(line, code, message));
        let last = path.members.len() - 1;
        if path.first == "asked" {
            return match place.asks.iter().find(|a| a.name == path.members[0]) {
                Some(ask) => Ok((Type::Value(&ask.kind), ask.optional)),
                None => wrong("R3", format!("no asks line of this step has the NAME \"{}\"", path.members[0])),
            };
        }
        let mut thing = place.alias(&path.first).unwrap_or(&path.first).to_string();
        if self.find_thing(&thing).is_none() {
            return wrong("R3", format!("\"{}\" is not a thing, and not an alias that this line can use", path.first));
        }
        for (index, name) in path.members.iter().enumerate() {
            match self.member(&thing, name) {
                None if name == "state" => return wrong("R10", format!("the thing \"{thing}\" has no states")),
                None => return wrong("R3", format!("the thing \"{thing}\" has no field or link \"{name}\"")),
                Some((Type::Many, _)) => return wrong("R10", format!("the link \"{name}\" has count \"many\"")),
                Some(found) if index == last => return Ok(found),
                Some((Type::Link(to), _)) if self.find_thing(to).is_some() => thing = to.to_string(),
                Some(_) => {
                    return wrong("R10", format!("a member stands after \"{name}\", which is not a link to a thing"));
                }
            }
        }
        wrong("R3", "this path leads to nothing".to_string())
    }

    /// The things that a test names. With `after`, a path with "before" does not count.
    fn named(&self, test: &'a Test, place: &Place<'a>, after: bool) -> HashSet<&'a str> {
        let mut out = HashSet::new();
        let mut add = |name: &'a str| {
            if name != "asked" && place.alias(name).is_none() {
                out.insert(name);
            }
        };
        let mut term = |term: &'a Term| match term {
            Term::Path(path) => add(&path.first),
            Term::Before(path) if !after => add(&path.first),
            _ => {}
        };
        match &test.right {
            Operand::Term(one) => term(one),
            Operand::Two(one, _, two) => {
                term(one);
                term(two);
            }
            _ => {}
        }
        let inner;
        let place_of_wheres = match &test.left {
            Left::Path(path) => {
                add(&path.first);
                if let Operand::Name(name) = &test.right
                    && let Ok((Type::Link(to), _)) = self.path(test.line, path, place)
                    && self.find_thing(to).is_some()
                {
                    add(name);
                }
                place
            }
            Left::Count { other, thing, alias } => {
                if *other {
                    out.insert(thing.as_str());
                }
                inner = place.with(alias, thing);
                &inner
            }
            Left::Sum { thing, alias, .. } => {
                inner = place.with(alias, thing);
                &inner
            }
        };
        for line in &test.wheres {
            out.extend(self.named(line, place_of_wheres, after));
        }
        out
    }

    // -- One test: R1 for its alias, R3, R10 to R13 ------------------------------------------------

    fn test(&mut self, test: &'a Test, place: &Place<'a>) {
        let (left, optional) = match &test.left {
            Left::Path(path) => match self.path(test.line, path, place) {
                Ok(found) => found,
                Err(problem) => return self.problems.push(problem),
            },
            Left::Count { thing, alias, .. } => {
                if !self.tally(test, thing, alias, place) {
                    return;
                }
                (Type::Value(&Kind::Number), false)
            }
            Left::Sum { thing, alias, member } => {
                if !self.tally(test, thing, alias, place) {
                    return;
                }
                match self.member(thing, member) {
                    Some((kind @ Type::Value(Kind::Number | Kind::Money | Kind::Span), _)) => (kind, false),
                    Some(_) => {
                        return self.fail(
                            test.line,
                            "R11",
                            format!("the member \"{member}\" is not of kind number, money or span"),
                        );
                    }
                    None => {
                        return self.fail(test.line, "R3", format!("the thing \"{thing}\" has no member \"{member}\""));
                    }
                }
            }
        };
        let ordered = matches!(
            left,
            Type::Value(Kind::Number | Kind::Money | Kind::Span | Kind::Moment | Kind::Date | Kind::Time)
        );
        if test.compare == Compare::Order && !ordered {
            return self.fail(test.line, "R11", "only \"=\" and \"!=\" can stand beside a left side of this kind");
        }
        self.right(test, left, optional, place);
    }

    /// The alias, the thing and the where lines of a count or a sum. False when the thing does not exist.
    fn tally(&mut self, test: &'a Test, thing: &'a str, alias: &'a str, place: &Place<'a>) -> bool {
        if self.names.contains(alias) || place.alias(alias).is_some() {
            self.fail(test.line, "R1", format!("the alias \"{alias}\" is already a NAME here"));
        }
        if self.find_thing(thing).is_none() {
            self.fail(test.line, "R3", format!("\"{thing}\" is not a thing"));
            return false;
        }
        let mut inner = place.with(alias, thing);
        inner.before = None;
        for line in &test.wheres {
            self.test(line, &inner);
        }
        true
    }

    fn right(&mut self, test: &'a Test, left: Type<'a>, optional: bool, place: &Place<'a>) {
        let line = test.line;
        match &test.right {
            Operand::Text => {
                if !matches!(left, Type::Value(Kind::Text | Kind::TextAnyCase)) {
                    self.fail(line, "R11", "a TEXT stands on the right, and the left side is not of kind text");
                }
            }
            Operand::YesOrNo => {
                if left != Type::Value(&Kind::YesOrNo) {
                    self.fail(
                        line,
                        "R11",
                        "\"yes\" or \"no\" stands on the right, and the left side is not of kind yes-or-no",
                    );
                }
            }
            Operand::Nothing => {
                if test.compare == Compare::Order || !optional {
                    self.fail(
                        line,
                        "R11",
                        "\"nothing\" stands only after \"=\" or \"!=\", beside a left side that is optional",
                    );
                }
            }
            Operand::Starter => match place.starter {
                Some(starter) if self.is_known_party(starter) => {
                    if left != Type::Link(starter) {
                        self.fail(
                            line,
                            "R12",
                            format!("the left side is not a link to \"{starter}\", which \"starter\" is here"),
                        );
                    }
                }
                _ => self.fail(line, "R12", "\"starter\" cannot stand here: no known party starts this"),
            },
            Operand::Name(name) => self.right_name(line, name, left, place),
            Operand::Term(term) => {
                let Some(right) = self.term(line, term, place) else { return };
                if !right.is(left) {
                    self.fail(line, "R11", "the two sides are not of the same kind");
                }
            }
            Operand::Two(one, sign, two) => {
                let (Some(one), Some(two)) = (self.term(line, one, place), self.term(line, two, place)) else { return };
                let span = Type::Value(&Kind::Span);
                let moment = Type::Value(&Kind::Moment);
                let good = match left {
                    Type::Value(Kind::Number | Kind::Money) => one.is(left) && two.is(left),
                    Type::Value(Kind::Span) => {
                        (one.is(span) && two.is(span)) || (*sign == Sign::Minus && one.is(moment) && two.is(moment))
                    }
                    Type::Value(Kind::Moment | Kind::Date) => one.is(left) && two.is(span),
                    _ => false,
                };
                if !good {
                    self.fail(line, "R11", "the result of the two terms is not of the kind of the left side");
                }
            }
        }
    }

    fn right_name(&mut self, line: usize, name: &str, left: Type<'a>, place: &Place<'a>) {
        match left {
            Type::State(thing) => {
                if !self.has_state(thing, name) {
                    self.fail(line, "R3", format!("\"{name}\" is not a state of \"{thing}\""));
                }
            }
            Type::Value(Kind::OneOf(list)) => {
                // A list that does not exist is a problem of the field.
                if self.find_list(list).is_some_and(|l| !l.items.iter().any(|i| i.name == name)) {
                    self.fail(line, "R3", format!("\"{name}\" is not an item of \"{list}\""));
                }
            }
            Type::Link(to) if self.find_thing(to).is_some() => {
                if place.alias(name).unwrap_or(name) != to {
                    self.fail(line, "R11", format!("\"{name}\" does not stand for an instance of \"{to}\""));
                }
            }
            _ => self.fail(line, "R11", format!("the NAME \"{name}\" cannot stand beside a left side of this kind")),
        }
    }

    fn term(&mut self, line: usize, term: &'a Term, place: &Place<'a>) -> Option<Side<'a>> {
        let path = match term {
            Term::Number => return Some(Side::Number),
            Term::Span => return Some(Side::Of(Type::Value(&Kind::Span))),
            Term::Now | Term::Today => {
                let (word, kind) =
                    if matches!(term, Term::Now) { ("now", &Kind::Moment) } else { ("today", &Kind::Date) };
                if !place.now {
                    self.fail(line, "R13", format!("\"{word}\" cannot stand in an always line"));
                }
                return Some(Side::Of(Type::Value(kind)));
            }
            Term::Path(path) => path,
            Term::Before(path) => {
                let first = path.first.as_str();
                match &place.before {
                    None => {
                        self.fail(line, "R13", "\"before\" stands only in an ensures line, and not in a where line")
                    }
                    Some(before) => {
                        let good = match place.alias(first) {
                            Some(_) => before.changes_each == Some(first),
                            None => first != "asked" && !before.created.contains(first),
                        };
                        if !good {
                            self.fail(line, "R13", format!("\"{first}\" has no value before this step, so \"before\" cannot stand in front of it"));
                        }
                    }
                }
                path
            }
        };
        match self.path(line, path, place) {
            Ok((kind, _)) => Some(Side::Of(kind)),
            Err(problem) => {
                self.problems.push(problem);
                None
            }
        }
    }

    fn has_state(&self, thing: &str, state: &str) -> bool {
        self.find_thing(thing).is_some_and(|t| t.states.iter().any(|s| s.name == state))
    }

    // -- The parts -----------------------------------------------------------------------------------

    fn names(&mut self) {
        let p = self.package;
        let mut all: Vec<(usize, &'a str)> = Vec::new();
        all.extend(p.platforms.iter().map(|x| (x.line, x.name.as_str())));
        all.extend(p.lists.iter().map(|x| (x.line, x.name.as_str())));
        all.extend(p.actors.iter().map(|x| (x.line, x.name.as_str())));
        all.extend(p.things.iter().map(|x| (x.line, x.name.as_str())));
        all.extend(p.flows.iter().map(|x| (x.line, x.name.as_str())));
        all.extend(p.statements.iter().map(|x| (x.line, x.name.as_str())));
        all.sort();
        for (line, name) in all {
            if !self.names.insert(name) {
                self.fail(line, "R1", format!("the NAME \"{name}\" is already used"));
            }
        }
    }

    /// R2: each NAME after the first one that is the same.
    fn different(&mut self, names: Vec<(usize, &str)>, what: &str) {
        let mut seen = HashSet::new();
        for (line, name) in names {
            if !seen.insert(name) {
                self.fail(line, "R2", format!("two {what} have the NAME \"{name}\""));
            }
        }
    }

    fn lists(&mut self) {
        for list in &self.package.lists {
            self.different(list.items.iter().map(|i| (i.line, i.name.as_str())).collect(), "items of this list");
        }
    }

    fn kind_exists(&mut self, field: &Field) {
        if let Kind::OneOf(list) = &field.kind
            && self.find_list(list).is_none()
        {
            self.fail(field.line, "R3", format!("\"{list}\" is not a list"));
        }
    }

    fn thing(&mut self, thing: &'a Thing) {
        let mut names: Vec<(usize, &str)> = thing.fields.iter().map(|x| (x.line, x.name.as_str())).collect();
        names.extend(thing.links.iter().map(|x| (x.line, x.name.as_str())));
        names.extend(thing.states.iter().map(|x| (x.line, x.name.as_str())));
        names.sort();
        self.different(names, "parts of this thing");
        thing.fields.iter().for_each(|field| self.kind_exists(field));
        for link in &thing.links {
            if self.find_actor(&link.to).is_some() {
                if !self.is_known_party(&link.to) {
                    self.fail(link.line, "R8", format!("\"{}\" is not a known party", link.to));
                }
            } else if self.find_thing(&link.to).is_none() {
                self.fail(link.line, "R3", format!("\"{}\" is not a thing or a party", link.to));
            }
        }
        if thing.states.is_empty() {
            if !thing.changes.is_empty() {
                self.fail(thing.line, "R6", format!("the thing \"{}\" has a change and no states", thing.name));
            }
        } else if thing.states.iter().filter(|s| s.start).count() != 1 {
            self.fail(
                thing.line,
                "R6",
                format!("the thing \"{}\" does not mark exactly one state with \"start\"", thing.name),
            );
        }
        for change in &thing.changes {
            for state in [&change.from, &change.to] {
                if !thing.states.is_empty() && !self.has_state(&thing.name, state) {
                    self.fail(change.line, "R3", format!("\"{state}\" is not a state of \"{}\"", thing.name));
                }
            }
            if change.from == change.to {
                self.fail(change.line, "R7", "a change names two different states");
            }
        }
        for unique in &thing.uniques {
            for member in &unique.members {
                if matches!(self.member(&thing.name, member), None | Some((Type::Many, _))) {
                    self.fail(
                        unique.line,
                        "R26",
                        format!("\"{member}\" cannot stand in a unique line of \"{}\"", thing.name),
                    );
                } else if twice(&unique.members, member) {
                    self.fail(unique.line, "R26", format!("\"{member}\" stands twice in this line"));
                }
            }
        }
        for test in &thing.always {
            let place = Place::default();
            if self.named(test, &place, false).iter().any(|name| *name != thing.name) {
                self.fail(test.line, "R9", format!("this always line names a thing that is not \"{}\"", thing.name));
            }
            self.test(test, &place);
        }
    }

    fn actor(&mut self, actor: &'a Actor) {
        if !self.package.flows.iter().any(|f| f.starter.name == actor.name) {
            self.fail(actor.line, "R4", format!("\"{}\" starts no flow", actor.name));
        }
        match &actor.kind {
            ActorKind::Person { uses, .. } | ActorKind::Program { uses } => {
                for platform in uses {
                    if !self.package.platforms.iter().any(|p| p.name == platform.name) {
                        self.fail(platform.line, "R3", format!("\"{}\" is not a platform", platform.name));
                    }
                }
            }
            ActorKind::Agent { judged_by } => judged_by.iter().for_each(|judge| self.judge(actor, judge)),
            ActorKind::Clock => {}
            ActorKind::Watch { when } => {
                let place = Place { now: true, ..Place::default() };
                let named: HashSet<&'a str> = when.iter().flat_map(|test| self.named(test, &place, false)).collect();
                match named.iter().next() {
                    Some(thing) if named.len() == 1 => {
                        self.watched.insert(&actor.name, thing);
                    }
                    _ => self.fail(
                        actor.line,
                        "R5",
                        format!("the when lines of \"{}\" do not name exactly one thing", actor.name),
                    ),
                }
                when.iter().for_each(|test| self.test(test, &place));
            }
        }
    }

    fn judge(&mut self, agent: &Actor, judge: &Ref) {
        let Some(statement) = self.package.statements.iter().find(|s| s.name == judge.name) else {
            return self.fail(judge.line, "R3", format!("\"{}\" is not a statement", judge.name));
        };
        let about_agent = statement.about.as_ref().is_some_and(|about| {
            *about == agent.name || self.package.flows.iter().any(|f| f.name == *about && f.starter.name == agent.name)
        });
        if statement.over.is_none() || !about_agent {
            self.fail(
                judge.line,
                "R25",
                format!(
                    "\"{}\" has no over line, or is not about \"{}\" or a flow that it starts",
                    judge.name, agent.name
                ),
            );
        }
    }

    fn access(&mut self, access: &'a Access) {
        if !self.is_party(&access.party) {
            self.fail(access.line, "R3", format!("\"{}\" is not a person, a program or an agent", access.party));
        }
        if self.find_thing(&access.thing).is_none() {
            self.fail(access.line, "R3", format!("\"{}\" is not a thing", access.thing));
        }
        let place = Place { starter: Some(&access.party), now: true, ..Place::default() };
        for test in &access.when {
            if self.named(test, &place, false).iter().any(|name| *name != access.thing) {
                self.fail(test.line, "R22", format!("this when line names a thing that is not \"{}\"", access.thing));
            }
            self.test(test, &place);
        }
    }

    fn statement(&mut self, statement: &Statement) {
        if let Some(about) = &statement.about
            && self.find_actor(about).is_none()
            && self.find_thing(about).is_none()
            && !self.package.flows.iter().any(|f| f.name == *about)
        {
            self.fail(statement.line, "R3", format!("\"{about}\" is not an actor, a thing or a flow"));
        }
        let Some(over) = &statement.over else { return };
        let Some(list) = self.find_list(&over.list) else {
            return self.fail(over.line, "R3", format!("\"{}\" is not a list", over.list));
        };
        // A whole number that is too long for usize is also more than the number of items.
        let pass = over.pass.parse::<usize>().unwrap_or(usize::MAX);
        if !is_whole_number(&over.pass) || pass < 1 || pass > list.items.len() {
            self.fail(over.line, "R24", format!("\"pass\" is not a whole NUMBER from 1 to {}", list.items.len()));
        }
        if list.items.iter().any(|item| !item.has_text) {
            self.fail(over.line, "R24", format!("an item of \"{}\" has no TEXT", over.list));
        }
    }

    // -- A flow -------------------------------------------------------------------------------------

    fn flow(&mut self, flow: &'a Flow) {
        self.different(flow.steps.iter().map(|s| (s.line, s.name.as_str())).collect(), "steps of this flow");
        let starter = flow.starter.name.as_str();
        if self.find_actor(starter).is_none() {
            return self.fail(flow.starter.line, "R3", format!("\"{starter}\" is not an actor"));
        }
        let mut sofar = Sofar { starter, watched: self.watched.get(starter).copied(), ..Sofar::default() };
        for step in &flow.steps {
            self.step(step, &mut sofar);
        }
        let place = Place { starter: Some(starter), now: true, ..Place::default() };
        for test in &flow.ends {
            let named = self.named(test, &place, false);
            if !named.iter().all(|name| sofar.knows(name)) {
                self.fail(test.line, "R16", "this end line names a thing that no line of the flow names");
            }
            if !named.is_disjoint(&sofar.removed) {
                self.fail(test.line, "R17", "this end line names a thing that a step removed");
            }
            self.test(test, &place);
        }
    }

    fn step(&mut self, step: &'a Step, sofar: &mut Sofar<'a>) {
        let party = self.is_party(sofar.starter);
        self.different(step.asks.iter().map(|a| (a.line, a.name.as_str())).collect(), "asks lines of this step");
        for ask in &step.asks {
            self.kind_exists(ask);
            if !party {
                self.fail(ask.line, "R13", "a clock or a watch starts this flow, so nobody can be asked");
            }
        }
        self.step_things(step, sofar);

        let of = |action| step.effects.iter().filter(move |e| e.action == action).map(|e| e.thing.as_str());
        let created: HashSet<&'a str> = of(Action::Creates).collect();
        let gone: HashSet<&'a str> = of(Action::Removes).collect();
        sofar.named.extend(step.finds.iter().map(|f| f.name.as_str()));
        sofar.named.extend(step.effects.iter().map(|e| e.thing.as_str()));

        let writes = |action| matches!(action, Action::Changes | Action::Removes);
        if step.once
            && (step.effects.iter().filter(|e| writes(e.action)).count() != 1
                || step.each.iter().any(|e| writes(e.action)))
        {
            self.fail(
                step.line,
                "R21",
                "a step with \"once\" has exactly one changes or removes line, and no such each-line",
            );
        }

        let place = Place { asks: &step.asks, starter: Some(sofar.starter), now: true, ..Place::default() };
        let aliases: Vec<&str> = step.each.iter().map(|e| e.alias.as_str()).collect();
        for each in &step.each {
            if self.names.contains(each.alias.as_str()) || twice(&aliases, &each.alias.as_str()) {
                self.fail(each.line, "R1", format!("the alias \"{}\" is already a NAME here", each.alias));
            }
            if self.find_thing(&each.thing).is_none() {
                continue;
            }
            let inner = place.with(&each.alias, &each.thing);
            each.wheres.iter().for_each(|test| self.requires(test, &inner, sofar, &created));
            each.ensures.iter().for_each(|test| self.ensures(test, &inner, sofar, step, Some(each), &created, &gone));
            if each.action == Action::Changes && each.members.iter().any(|m| m == "state") {
                self.state_change(each.line, &each.thing, &each.alias, &each.wheres, &each.ensures);
            }
        }
        step.requires.iter().for_each(|test| self.requires(test, &place, sofar, &created));
        step.ensures.iter().for_each(|test| self.ensures(test, &place, sofar, step, None, &created, &gone));
        for effect in step.effects.iter().filter(|e| e.action == Action::Changes) {
            if effect.members.iter().any(|m| m == "state") {
                self.state_change(step.line, &effect.thing, &effect.thing, &step.requires, &step.ensures);
            }
        }
        sofar.removed.extend(gone);
    }

    /// R3, R14, R15, R17, R19 and R23 for the finds lines and the effects.
    fn step_things(&mut self, step: &'a Step, sofar: &Sofar<'a>) {
        let writers: Vec<&str> =
            step.effects.iter().filter(|e| e.action != Action::Reads).map(|e| e.thing.as_str()).collect();
        let readers: Vec<&str> =
            step.effects.iter().filter(|e| e.action == Action::Reads).map(|e| e.thing.as_str()).collect();
        let found: Vec<&str> = step.finds.iter().map(|f| f.name.as_str()).collect();
        for find in &step.finds {
            let name = find.name.as_str();
            if self.find_thing(name).is_none() {
                self.fail(find.line, "R3", format!("\"{name}\" is not a thing"));
            }
            if twice(&found, &name) || writers.contains(&name) || readers.contains(&name) {
                self.fail(
                    find.line,
                    "R14",
                    format!("\"{name}\" is in this finds line and in another line of the step"),
                );
            }
            if sofar.removed.contains(name) {
                self.fail(find.line, "R17", format!("an earlier step removed \"{name}\""));
            }
        }
        for effect in &step.effects {
            let name = effect.thing.as_str();
            if !self.effect(effect.line, effect.action, name, &effect.members, sofar.starter) {
                continue;
            }
            let same = if effect.action == Action::Reads { &readers } else { &writers };
            if twice(same, &name) {
                self.fail(effect.line, "R14", format!("two lines of this step do this kind of thing with \"{name}\""));
            }
            if sofar.removed.contains(name) {
                self.fail(effect.line, "R17", format!("an earlier step removed \"{name}\""));
            }
            if effect.action == Action::Creates && sofar.named.contains(name) {
                self.fail(effect.line, "R15", format!("an earlier step names \"{name}\""));
            }
            if effect.action == Action::Creates && sofar.watched == Some(name) {
                self.fail(effect.line, "R15", format!("\"{name}\" is the thing of the watch that starts this flow"));
            }
        }
        for each in &step.each {
            self.effect(each.line, each.action, &each.thing, &each.members, sofar.starter);
        }
    }

    /// R3, R19 and R23, for an effect and for an each-line. False when the thing does not exist.
    fn effect(&mut self, line: usize, action: Action, thing: &str, members: &[String], starter: &str) -> bool {
        if self.find_thing(thing).is_none() {
            self.fail(line, "R3", format!("\"{thing}\" is not a thing"));
            return false;
        }
        let allowed = |a: &Access| a.party == starter && a.action == action && a.thing == thing;
        if self.is_party(starter) && !self.package.access.iter().any(allowed) {
            self.fail(line, "R23", format!("no access rule says \"{starter} {} {thing}\"", action.word()));
        }
        for member in members {
            if self.member(thing, member).is_none() {
                self.fail(line, "R19", format!("\"{member}\" is not a member of \"{thing}\""));
            } else if twice(members, member) {
                self.fail(line, "R19", format!("\"{member}\" stands twice in this line"));
            }
        }
        true
    }

    /// A requires line, or a where line of an each-line.
    fn requires(&mut self, test: &'a Test, place: &Place<'a>, sofar: &Sofar<'a>, created: &HashSet<&'a str>) {
        let named = self.named(test, place, false);
        if !named.iter().all(|name| sofar.knows(name)) {
            self.fail(test.line, "R16", "this line names a thing that no line of this step or an earlier step names");
        }
        if !named.is_disjoint(created) {
            self.fail(test.line, "R16", "this line is read before the step, and names a thing that the step creates");
        }
        if !named.is_disjoint(&sofar.removed) {
            self.fail(test.line, "R17", "this line names a thing that an earlier step removed");
        }
        self.test(test, place);
    }

    #[allow(clippy::too_many_arguments)]
    fn ensures(
        &mut self,
        test: &'a Test,
        place: &Place<'a>,
        sofar: &Sofar<'a>,
        step: &'a Step,
        each: Option<&'a Each>,
        created: &HashSet<&'a str>,
        gone: &HashSet<&'a str>,
    ) {
        let named = self.named(test, place, false);
        if !named.iter().all(|name| sofar.knows(name)) {
            self.fail(test.line, "R16", "this line names a thing that no line of this step or an earlier step names");
        }
        if !self.named(test, place, true).is_disjoint(gone) {
            self.fail(test.line, "R16", "this line names a thing that the step removes, without \"before\"");
        }
        if !named.is_disjoint(&sofar.removed) {
            self.fail(test.line, "R17", "this line names a thing that an earlier step removed");
        }
        let mut place = place.clone();
        let changes_each = each.filter(|e| e.action == Action::Changes).map(|e| e.alias.as_str());
        place.before = Some(Before { created: created.clone(), changes_each });
        self.test(test, &place);

        // R18, and the first half of R20.
        let Left::Path(path) = &test.left else { return };
        let (first, member) = (path.first.as_str(), &path.members[0]);
        let each = each.filter(|e| e.alias == first);
        let new = each.map_or(created.contains(first), |e| e.action == Action::Creates);
        let listed = match each {
            Some(each) => each.members.contains(member),
            None => step
                .effects
                .iter()
                .any(|e| e.action == Action::Changes && e.thing == first && e.members.contains(member)),
        };
        if path.members.len() != 1 || !(new || listed) {
            return self.fail(
                test.line,
                "R18",
                format!("this step does not create \"{first}\", and does not change its \"{member}\""),
            );
        }
        let thing = self.find_thing(each.map_or(first, |e| &e.thing));
        let Some(thing) = thing.filter(|t| member == "state" && !t.states.is_empty()) else { return };
        if test.compare != Compare::Same {
            self.fail(test.line, "R20", "an ensures line about a state uses \"=\"");
        } else if new {
            let start =
                matches!(&test.right, Operand::Name(name) if thing.states.iter().any(|s| s.start && s.name == *name));
            if !start {
                self.fail(test.line, "R20", format!("a new \"{}\" is in its start state", thing.name));
            }
        }
    }

    /// The second half of R20. `name` is how the lines call the instance: the thing or the alias.
    fn state_change(&mut self, line: usize, thing: &str, name: &str, before: &[Test], after: &[Test]) {
        let Some(thing) = self.find_thing(thing).filter(|t| !t.states.is_empty()) else { return };
        let about = |test: &&Test| matches!(&test.left, Left::Path(p) if p.first == name && p.members == ["state"]);
        let only = |tests: &[Test]| {
            let mut lines = tests.iter().filter(about);
            match (lines.next(), lines.next()) {
                (Some(Test { line, compare: Compare::Same, right: Operand::Name(state), .. }), None) => {
                    Some((*line, state.clone()))
                }
                _ => None,
            }
        };
        let (Some((_, from)), Some((at, to))) = (only(before), only(after)) else {
            return self.fail(line, "R20", format!(
                "the state of \"{}\" changes, so one line before and one ensures line must each say \"{name}.state =\" and a state",
                thing.name));
        };
        if !thing.changes.iter().any(|c| c.from == from && c.to == to) {
            self.fail(at, "R20", format!("\"{}\" has no change {from} to {to}", thing.name));
        }
    }
}

/// What a flow did before the present line.
#[derive(Default)]
struct Sofar<'a> {
    starter: &'a str,
    watched: Option<&'a str>,
    named: HashSet<&'a str>,
    removed: HashSet<&'a str>,
}

impl Sofar<'_> {
    fn knows(&self, thing: &str) -> bool {
        self.named.contains(thing) || self.watched == Some(thing)
    }
}

/// One term on the right side. A NUMBER alone is of two kinds.
#[derive(Clone, Copy)]
enum Side<'a> {
    Number,
    Of(Type<'a>),
}

impl Side<'_> {
    fn is(self, left: Type) -> bool {
        let text = |t: Type| matches!(t, Type::Value(Kind::Text | Kind::TextAnyCase));
        match self {
            Side::Number => matches!(left, Type::Value(Kind::Number | Kind::Money)),
            Side::Of(right) => right == left || (text(right) && text(left)),
        }
    }
}
