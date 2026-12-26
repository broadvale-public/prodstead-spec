//! Makes random requests to a running build, and asks `judge` if each change is one that the package allows.

use std::collections::{BTreeMap, BTreeSet};
use std::io::{BufRead, BufReader, Write};
use std::process::{Child, ChildStdin, ChildStdout, Command, ExitCode, Stdio};
use std::time::{SystemTime, UNIX_EPOCH};

use prodstead_check::form::*;
use prodstead_check::json::Json;
use prodstead_check::judge::*;
use prodstead_check::{check, form, text};

const HELP: &str = "\
verify PACKAGE [--seed N] [--requests N] -- ADAPTER...

Compares a running build with a valid package. ADAPTER is a command that talks with the build. The messages are
in verify/README.md. The same seed asks for the same things in the same order, as far as the build allows it.
Exit code: 0 nothing is refuted, 1 one or more claims are refuted, 2 the check could not run.";

fn main() -> ExitCode {
    match run(std::env::args().skip(1).collect()) {
        Ok(refuted) => ExitCode::from(u8::from(refuted)),
        Err(message) => {
            eprintln!("{message}");
            ExitCode::from(2)
        }
    }
}

fn run(args: Vec<String>) -> Result<bool, String> {
    let split = args.iter().position(|a| a == "--").ok_or(HELP)?;
    let (own, adapter) = (&args[..split], &args[split + 1..]);
    let number = |name: &str, usual: u64| match own.iter().position(|a| a == name) {
        None => Ok(usual),
        Some(at) => own.get(at + 1).and_then(|n| n.parse().ok()).ok_or(format!("{name} needs a number")),
    };
    let (seed, requests) = (number("--seed", 1)?, number("--requests", 2000)?);
    let file = own.first().filter(|f| !f.starts_with("--")).ok_or(HELP)?;
    let bytes = std::fs::read(file).map_err(|e| format!("{file}: cannot be read: {e}"))?;
    if !check(&bytes).is_empty() {
        return Err(format!("{file} is not valid. Use the tool check to see why."));
    }
    let package = text::read(&bytes).and_then(|parts| form::read(&parts)).map_err(|_| "the package is not valid")?;
    let mut session = Session::new(&package, Adapter::start(adapter)?, seed)?;
    for n in 1..=requests {
        if session.shakes && n % 60 == 0 {
            let seed = session.dice.below(1 << 30) as f64;
            session.adapter.ask(&Json::of([("do", "shake".into()), ("seed", Json::Number(seed))]))?;
            session.store = session.read_store()?;
        }
        if !session.others.is_empty() && session.dice.below(5) == 0 { session.other()? } else { session.step()? }
    }
    session.statements()?;
    session.report(requests);
    Ok(!session.found.is_empty())
}

struct Adapter {
    child: Child,
    to: ChildStdin,
    from: BufReader<ChildStdout>,
}

impl Adapter {
    fn start(command: &[String]) -> Result<Adapter, String> {
        let (program, args) = command.split_first().ok_or("after -- there is no adapter command")?;
        let child = Command::new(program).args(args).stdin(Stdio::piped()).stdout(Stdio::piped()).spawn();
        let mut child = child.map_err(|e| format!("the adapter does not start: {e}"))?;
        let (Some(to), Some(from)) = (child.stdin.take(), child.stdout.take()) else { return Err("no pipes".into()) };
        Ok(Adapter { child, to, from: BufReader::new(from) })
    }

    fn ask(&mut self, message: &Json) -> Result<Json, String> {
        writeln!(self.to, "{message}").map_err(|e| format!("the adapter does not listen: {e}"))?;
        let mut line = String::new();
        self.from.read_line(&mut line).map_err(|e| format!("the adapter gives no text: {e}"))?;
        if line.is_empty() {
            return Err(format!("the adapter stopped at {message}"));
        }
        let reply = Json::read(&line).map_err(|e| format!("the adapter answered {message} with: {line}{e}"))?;
        match reply.get("error").text() {
            Some(error) => Err(format!("the adapter says: {error}")),
            None => Ok(reply),
        }
    }
}

impl Drop for Adapter {
    fn drop(&mut self) {
        _ = self.child.kill();
        _ = self.child.wait();
    }
}

/// For a fault that no request shows, only the store or a statement. No individual has this id.
const NOBODY: Option<&str> = Some("");

/// SplitMix64.
struct Dice(u64);

impl Dice {
    fn below(&mut self, n: usize) -> usize {
        self.0 = self.0.wrapping_add(0x9E37_79B9_7F4A_7C15);
        let mut z = self.0;
        z = (z ^ (z >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
        ((z ^ (z >> 31)) % n.max(1) as u64) as usize
    }

    fn pick<'t, T>(&mut self, all: &'t [T]) -> Option<&'t T> {
        if all.is_empty() { None } else { all.get(self.below(all.len())) }
    }
}

/// A run of a flow that is not at its end.
#[derive(Clone)]
struct Run<'p> {
    flow: &'p Flow,
    at: usize,
    who: Option<String>,
    bind: Bind,
}

/// What came back from a request.
struct Answer {
    done: bool,
    reply: String,
    gave: Vec<(String, String, Holds)>,
}

struct Finding {
    times: usize,
    example: String,
}

struct Session<'p> {
    judge: Judge<'p>,
    adapter: Adapter,
    dice: Dice,
    /// For each actor, who can play it. None is a person who is not known, a clock or a watch.
    people: BTreeMap<String, Vec<Option<String>>>,
    samples: BTreeMap<String, Vec<Json>>,
    others: Vec<String>,
    shakes: bool,
    /// The platform through which the adapter asks.
    platform: String,
    store: Store,
    /// The order in which the instances came, so that the same seed picks the same ones.
    order: BTreeMap<String, Vec<String>>,
    runs: Vec<Run<'p>>,
    counter: usize,
    /// How many requests the adapter did not make.
    skipped: u64,
    found: BTreeMap<(String, String, String), Finding>,
    notes: BTreeMap<String, usize>,
    covered: BTreeMap<String, usize>,
}

fn now() -> f64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map_or(0.0, |t| t.as_secs_f64())
}

impl<'p> Session<'p> {
    fn new(package: &'p Package, mut adapter: Adapter, seed: u64) -> Result<Self, String> {
        let start = adapter.ask(&Json::of([("do", "start".into())]))?;
        let people = start
            .get("people")
            .map()
            .map(|(actor, all)| (actor.clone(), all.list().iter().map(|who| who.text().map(str::to_string)).collect()));
        let mut session = Session {
            judge: Judge { package },
            people: people.collect(),
            samples: start.get("values").map().map(|(name, all)| (name.clone(), all.list().to_vec())).collect(),
            others: start.get("others").list().iter().filter_map(|o| o.text().map(str::to_string)).collect(),
            shakes: *start.get("shakes") == Json::Bool(true),
            platform: start.get("platform").text().unwrap_or_default().to_string(),
            adapter,
            dice: Dice(seed),
            store: Store::new(),
            order: BTreeMap::new(),
            runs: Vec::new(),
            counter: 0,
            skipped: 0,
            found: BTreeMap::new(),
            notes: BTreeMap::new(),
            covered: BTreeMap::new(),
        };
        if !package.flows.iter().any(|f| session.people.contains_key(&f.starter.name)) {
            return Err("the adapter names no people for any starter of a flow".into());
        }
        session.store = session.read_store()?;
        Ok(session)
    }

    fn holds(&self, thing: &Thing, json: &Json, all: bool) -> Result<Holds, String> {
        let mut holds = Holds::new();
        for member in members(thing) {
            let kind = thing.fields.iter().find(|f| f.name == member).map(|f| &f.kind);
            let count = thing.links.iter().find(|l| l.name == member).map(|l| l.count);
            let given = json.map().find(|(name, _)| *name == member).map(|(_, value)| value);
            match given {
                Some(value) => {
                    let value = Value::read(kind, count, value).map_err(|e| format!("{}.{member}: {e}", thing.name))?;
                    holds.insert(member.to_string(), value);
                }
                None if all => return Err(format!("the store of the adapter has a {} without {member}", thing.name)),
                None => {}
            }
        }
        match json.map().find(|(name, _)| !holds.contains_key(*name)) {
            Some((name, _)) => {
                Err(format!("the adapter gives {}.{name}, and the package has no such member", thing.name))
            }
            None => Ok(holds),
        }
    }

    fn read_store(&mut self) -> Result<Store, String> {
        let reply = self.adapter.ask(&Json::of([("do", "store".into())]))?;
        let mut store = Store::new();
        for thing in &self.judge.package.things {
            let given = reply.get("store").get(&thing.name);
            if !matches!(given, Json::Map(_)) {
                return Err(format!("the store of the adapter has no \"{}\"", thing.name));
            }
            let mut all = BTreeMap::new();
            for (id, holds) in given.map() {
                all.insert(id.clone(), self.holds(thing, holds, true)?);
            }
            let order = self.order.entry(thing.name.clone()).or_default();
            order.retain(|id| all.contains_key(id));
            let new: Vec<String> = all.keys().filter(|id| !order.contains(id)).cloned().collect();
            order.extend(new);
            store.insert(thing.name.clone(), all);
        }
        Ok(store)
    }

    fn answer(&self, reply: &Json) -> Result<Answer, String> {
        let mut gave = Vec::new();
        for item in reply.get("gave").list() {
            let (Some(name), Some(id)) = (item.get("thing").text(), item.get("id").text()) else {
                return Err(format!("the adapter gave {item} without a thing and an id"));
            };
            let thing = self.judge.thing(name).ok_or(format!("the adapter gave a \"{name}\", which is not a thing"))?;
            gave.push((name.to_string(), id.to_string(), self.holds(thing, item.get("holds"), false)?));
        }
        let reply_text = reply.get("reply").text().unwrap_or_default();
        Ok(Answer { done: *reply.get("done") == Json::Bool(true), reply: reply_text.chars().take(160).collect(), gave })
    }

    // -- What is written down ----------------------------------------------------------------------

    fn cover(&mut self, claim: String) {
        *self.covered.entry(claim).or_default() += 1;
    }

    fn note(&mut self, text: String) {
        *self.notes.entry(text).or_default() += 1;
    }

    fn refute(&mut self, claim: String, what: String, who: Option<&str>, example: impl FnOnce() -> String) {
        let by = if who == NOBODY { "seen in the data".into() } else { format!("by {}", self.parties(who).join("/")) };
        self.cover(claim.clone());
        self.found.entry((claim, what, by)).or_insert_with(|| Finding { times: 0, example: example() }).times += 1;
    }

    /// The parties that this individual can be.
    fn parties(&self, who: Option<&str>) -> Vec<String> {
        self.people.iter().filter(|(_, all)| all.iter().any(|w| w.as_deref() == who)).map(|(p, _)| p.clone()).collect()
    }

    /// The faults of a claim, for the moment inside the request that fits best.
    fn moments(&self, from: f64, to: f64, judge: impl Fn(f64) -> Vec<Fault>) -> Vec<Fault> {
        let mut best = judge(from.floor());
        let mut now = from.floor() + 1.0;
        while !best.is_empty() && now <= to {
            let faults = judge(now);
            if faults.len() < best.len() {
                best = faults;
            }
            now += 1.0;
        }
        best
    }

    /// Is there a step of one of these parties that explains the change?
    fn explained(&self, parties: &[String], m: &Move, to: f64) -> Result<(), String> {
        let mut nearest = (usize::MAX, String::from("no step"));
        for flow in self.judge.package.flows.iter().filter(|f| parties.contains(&f.starter.name)) {
            let party = self.judge.party(flow);
            for (index, step) in flow.steps.iter().enumerate() {
                let ends: &[Test] = if index + 1 == flow.steps.len() { &flow.ends } else { &[] };
                let faults = self.moments(m.now, to, |now| {
                    let m = Move { now, ..m.clone() };
                    self.judge.first(step, &m, |m| {
                        let mut faults = self.judge.before(step, party, m);
                        if !faults.iter().any(|f| f.1.starts_with("M10a")) {
                            faults.extend(self.judge.after(step, ends, party, m));
                        }
                        faults
                    })
                });
                match faults.first() {
                    None => return Ok(()),
                    Some((_, text)) if faults.len() < nearest.0 && !text.starts_with("M10a") => {
                        nearest = (faults.len(), format!("{}.{}: {text}", flow.name, step.name));
                    }
                    _ => {}
                }
            }
        }
        Err(nearest.1)
    }

    /// `asked` is the move of the request: what was asked, what was picked, by whom and when.
    fn giving(&mut self, label: &str, asked: &Move, answer: &Answer) {
        let (who, before, after) = (asked.who, asked.before, asked.after);
        for (thing, id, holds) in &answer.gave {
            let claim = format!("giving {thing}");
            let instance = |store: &Store| store[thing].get(id).cloned();
            let Some(stored) = instance(before).or_else(|| instance(after)) else {
                self.note(format!("{label}: gave a {thing} that is not in the store"));
                continue;
            };
            let place = if before[thing].contains_key(id) { before } else { after };
            // A step may name what an earlier step picked. The reply may also belong to another step, with other picks.
            let picked = Move { before: place, after: place, ..asked.clone() };
            let open = Move { bind: Bind::new(), ..picked.clone() };
            let (mut allowed, mut why) = (BTreeSet::new(), None);
            for party in self.parties(who) {
                for m in [&picked, &open] {
                    let (more, reason) = self.judge.may_give(&party, thing, id, m);
                    allowed.extend(more);
                    why = why.or(reason);
                }
            }
            let example = |what: &str| format!("{what}, it holds {}", show(&stored));
            if let Some(member) = holds.keys().find(|member| !allowed.contains(*member)) {
                let why = why.unwrap_or("no flow of this party reads it".into());
                self.refute(claim, format!("{member} was given, asked with: {label}"), who, || example(&why));
            } else {
                self.cover(claim.clone());
                let now_holds = instance(after);
                let differs = |member: &&String| {
                    stored.get(*member) != holds.get(*member)
                        && now_holds.as_ref().is_none_or(|h| h.get(*member) != holds.get(*member))
                };
                if let Some(member) = holds.keys().find(differs) {
                    let what = format!("{member} in the reply is not what the store holds, asked with: {label}");
                    self.refute(claim, what, who, || example(&show(holds)));
                }
            }
        }
    }

    // -- Requests ----------------------------------------------------------------------------------

    fn value(&mut self, ask: &Field, place: &str) -> Json {
        if ask.optional && self.dice.below(3) == 0 {
            return Json::Null;
        }
        if let Kind::OneOf(list) = &ask.kind {
            let list = self.judge.package.lists.iter().find(|l| l.name == *list);
            let items: Vec<&str> = list.into_iter().flat_map(|l| &l.items).map(|i| i.name.as_str()).collect();
            return self.dice.pick(&items).map_or(Json::Null, |i| Json::from(*i));
        }
        self.counter += 1;
        // Sometimes a value that is there already: for the unique lines.
        if self.dice.below(6) == 0 {
            let same = |t: &&Thing| t.fields.iter().any(|f| f.name == ask.name && f.kind == ask.kind);
            let things: Vec<&str> = self.judge.package.things.iter().filter(same).map(|t| t.name.as_str()).collect();
            let old: Vec<Json> = things
                .iter()
                .flat_map(|t| self.store[*t].values().filter_map(|h| h.get(&ask.name)))
                .filter(|v| **v != Value::Nothing)
                .map(Value::json)
                .collect();
            if let Some(old) = self.dice.pick(&old) {
                return old.clone();
            }
        }
        let samples =
            [format!("{place}.{}", ask.name), ask.name.clone()].iter().find_map(|k| self.samples.get(k)).cloned();
        if let Some(samples) = samples {
            return match self.dice.pick(&samples) {
                Some(Json::Text(t)) => Json::Text(t.replace("{n}", &self.counter.to_string())),
                Some(other) => other.clone(),
                None => Json::Null,
            };
        }
        let moment = now().floor() + (self.dice.below(20) as f64 - 10.0) * 43_200.0;
        match ask.kind {
            Kind::Number | Kind::Money => Json::Number([0.0, 1.0, 2.0, 10.0, 99.0, 1000.0][self.dice.below(6)]),
            Kind::YesOrNo => Json::from(["yes", "no"][self.dice.below(2)]),
            Kind::Date => Json::Text(date_of(moment)),
            Kind::Time => Json::Text(format!("{:02}:{:02}", self.dice.below(24), self.dice.below(60))),
            Kind::Moment => Json::Number(moment),
            Kind::Span => Json::Number([60.0, 3600.0, 86_400.0][self.dice.below(3)]),
            _ => {
                let start =
                    ["plain", "two words", "नमस्ते 🙂", "<b>\"quoted\"</b>", "line one\nline two"][self.dice.below(5)];
                Json::Text(format!("{start} {}", self.counter))
            }
        }
    }

    fn next_run(&mut self) -> Option<Run<'p>> {
        if !self.runs.is_empty() && self.dice.below(2) == 0 {
            let at = self.dice.below(self.runs.len());
            return Some(self.runs.swap_remove(at));
        }
        // A flow that creates something comes more often, so that the others have something to work on.
        let mut flows: Vec<&'p Flow> = Vec::new();
        for flow in self.judge.package.flows.iter().filter(|f| self.people.contains_key(&f.starter.name)) {
            let creates = flow.steps.iter().any(|s| {
                s.effects.iter().any(|e| e.action == Action::Creates)
                    || s.each.iter().any(|e| e.action == Action::Creates)
            });
            flows.extend(std::iter::repeat_n(flow, if creates { 3 } else { 1 }));
        }
        let flow = *self.dice.pick(&flows)?;
        let who = self.dice.pick(&self.people[&flow.starter.name])?.clone();
        Some(Run { flow, at: 0, who, bind: Bind::new() })
    }

    fn step(&mut self) -> Result<(), String> {
        let Some(mut run) = self.next_run() else { return Ok(()) };
        let (flow, step) = (run.flow, &run.flow.steps[run.at]);
        let place = format!("{}.{}", flow.name, step.name);
        let who = run.who.clone();
        for thing in Judge::picks(step) {
            if run.bind.contains_key(thing) {
                continue;
            }
            // Mostly one that has a link to the person who asks. Sometimes one of somebody else.
            let all = self.order[thing].clone();
            let me = who.clone().map(Value::Text);
            let own = |id: &&String| me.as_ref().is_some_and(|me| self.store[thing][*id].values().any(|v| v == me));
            let own: Vec<String> = all.iter().filter(own).cloned().collect();
            let from = if !own.is_empty() && self.dice.below(5) < 3 { own } else { all };
            if let Some(id) = self.dice.pick(&from) {
                run.bind.insert(thing.to_string(), (thing.to_string(), id.clone()));
            }
        }
        let mut given = BTreeMap::new();
        for ask in &step.asks {
            given.insert(ask.name.clone(), self.value(ask, &place));
        }
        let mut asked = BTreeMap::new();
        for ask in &step.asks {
            asked.insert(ask.name.clone(), Value::read(Some(&ask.kind), None, &given[&ask.name])?);
        }
        let picked = run.bind.iter().map(|(name, (_, id))| (name.clone(), Json::Text(id.clone()))).collect();
        let message = Json::of([
            ("do", "step".into()),
            ("flow", flow.name.as_str().into()),
            ("step", step.name.as_str().into()),
            ("who", who.as_deref().map_or(Json::Null, Json::from)),
            ("asked", Json::Map(given)),
            ("picked", Json::Map(picked)),
        ]);
        let from = now();
        let reply = self.adapter.ask(&message)?;
        let to = now();
        if *reply.get("skip") == Json::Bool(true) {
            self.skipped += 1;
            return Ok(());
        }
        let answer = self.answer(&reply)?;
        let after = self.read_store()?;
        let before = std::mem::replace(&mut self.store, after.clone());
        let who = who.as_deref();
        let party = self.judge.party(flow);
        let m = Move { before: &before, after: &after, bind: run.bind.clone(), asked: &asked, who, now: from.floor() };
        let writes = step.effects.iter().any(|e| e.action != Action::Reads)
            || step.each.iter().any(|e| e.action != Action::Reads);
        let mut faults = self.moments(from, to, |now| self.judge.before(step, party, &Move { now, ..m.clone() }));
        let (claim_before, claim_after) = (format!("step before {place}"), format!("step after {place}"));
        let example = || format!("{message}, reply {}", answer.reply);
        if !answer.done {
            if before != after {
                self.refute(claim_after, "the build refused, and the store changed".into(), who, example);
            } else if faults.is_empty() {
                // The access line of a new instance is about what it holds, and a refused request made none.
                let access = &self.judge.package.access;
                let open = |e: &&Effect| {
                    let mut own = access.iter().filter(|a| {
                        Some(a.party.as_str()) == party && a.action == Action::Creates && a.thing == e.thing
                    });
                    party.is_some() && own.all(|a| !a.when.is_empty())
                };
                let said = match step.effects.iter().filter(|e| e.action == Action::Creates).find(open) {
                    Some(e) => format!("the build refused, maybe because of the access line for a new {}", e.thing),
                    None => "the package allows it, and the build refused".to_string(),
                };
                self.note(format!("{place}: {said}: {}", plain(&answer.reply)));
            } else {
                self.cover(claim_before);
                for each in step.effects.iter().filter(|e| e.action == Action::Reads) {
                    self.cover(format!("giving {}", each.thing));
                }
            }
            return Ok(());
        }
        if writes && before == after {
            match faults.first() {
                Some(fault) => {
                    self.cover(claim_before);
                    self.note(format!("{place}: not allowed ({}), the build said yes and changed nothing", fault.1));
                }
                None => {
                    let ends: &[Test] = if run.at + 1 == flow.steps.len() { &flow.ends } else { &[] };
                    let rest =
                        self.moments(from, to, |now| self.judge.after(step, ends, party, &Move { now, ..m.clone() }));
                    if let Some(fault) = rest.first() {
                        self.note(format!("{place}: allowed, the build said yes, and nothing changed: {}", fault.1));
                    }
                }
            }
            return Ok(());
        }
        let last = run.at + 1 == flow.steps.len();
        let ends: &[Test] = if last { &flow.ends } else { &[] };
        if writes && !faults.iter().any(|f| f.1.starts_with("M10a")) {
            faults = self.moments(from, to, |now| {
                let m = Move { now, ..m.clone() };
                let mut faults = self.judge.before(step, party, &m);
                faults.extend(self.judge.after(step, ends, party, &m));
                faults
            });
        }
        // Somebody who is of two parties may do it as the other one.
        let others: Vec<String> = self.parties(who).into_iter().filter(|p| Some(p.as_str()) != party).collect();
        if !faults.is_empty() && !others.is_empty() {
            let open = Move { bind: Bind::new(), ..m.clone() };
            if !writes || self.explained(&others, &open, to).is_ok() {
                faults.clear();
            }
        }
        self.giving(&place, &m, &answer);
        for each in step.each.iter().filter(|e| e.action == Action::Reads) {
            let gave = |id: &String| answer.gave.iter().any(|(thing, x, _)| *thing == each.thing && x == id);
            if let Some(id) = self.judge.covered(each, step, &m).iter().find(|id| !gave(id)) {
                let what = format!("the reply leaves out a {} that the where lines cover", each.thing);
                self.refute(claim_after.clone(), what, who, || show(&before[&each.thing][id]));
            }
        }
        self.cover(claim_before);
        self.cover(claim_after);
        if last && !flow.ends.is_empty() {
            self.cover(format!("end line {}", flow.name));
        }
        if run.at == 0 {
            self.cover(format!("flow {}", flow.name));
            self.cover(format!("uses line {} {}", flow.starter.name, self.platform));
        }
        for (claim, text) in faults {
            let claim = match claim {
                Claim::Before => format!("step before {place}"),
                Claim::End => format!("end line {}", flow.name),
                _ => format!("step after {place}"),
            };
            self.refute(claim, text, who, example);
        }
        self.changed(&before, &after, from);
        for thing in step.effects.iter().filter(|e| e.action == Action::Creates).map(|e| &e.thing) {
            if let Some(id) = after[thing].keys().find(|id| !before[thing].contains_key(*id)) {
                run.bind.insert(thing.clone(), (thing.clone(), id.clone()));
            }
        }
        run.bind.retain(|_, (thing, id)| after[thing].contains_key(id));
        run.at += 1;
        if run.at < flow.steps.len() {
            self.runs.push(run);
            if self.runs.len() > 12 {
                self.runs.remove(0);
            }
        }
        Ok(())
    }

    /// A request that has no flow of its own. The adapter chooses who asks and for what.
    fn other(&mut self) -> Result<(), String> {
        let Some(name) = self.dice.pick(&self.others).cloned() else { return Ok(()) };
        let seed = Json::Number(self.dice.below(1 << 30) as f64);
        let message = Json::of([("do", "other".into()), ("name", name.as_str().into()), ("seed", seed)]);
        let from = now();
        let reply = self.adapter.ask(&message)?;
        let to = now();
        if *reply.get("skip") == Json::Bool(true) {
            self.skipped += 1;
            return Ok(());
        }
        let answer = self.answer(&reply)?;
        let who = reply.get("who").text();
        // The kind of an asked value is the one of the first asks line with its name.
        let asks: Vec<&Field> = self.judge.package.flows.iter().flat_map(|f| &f.steps).flat_map(|s| &s.asks).collect();
        let mut asked = BTreeMap::new();
        for (name, value) in reply.get("asked").map() {
            let kind = asks.iter().find(|a| a.name == *name).map(|a| &a.kind);
            asked.insert(name.clone(), Value::read(kind, None, value)?);
        }
        let after = self.read_store()?;
        let before = std::mem::replace(&mut self.store, after.clone());
        let label = format!("\"{name}\"");
        let m = Move { before: &before, after: &after, bind: Bind::new(), asked: &asked, who, now: from.floor() };
        self.giving(&label, &m, &answer);
        if before != after {
            if *reply.get("done") == Json::Bool(false) {
                self.note(format!("{label}: the build refused, and the store changed"));
            }
            if let Err(nearest) = self.explained(&self.parties(who), &m, to) {
                let changed = |t: &&Thing| before[&t.name] != after[&t.name];
                let thing = self.judge.package.things.iter().find(changed).map_or("", |t| t.name.as_str()).to_string();
                self.refute(
                    format!("thing {thing}"),
                    format!("{label} changed the store, and no step allows it"),
                    who,
                    || format!("nearest is {nearest}. Asked {}", reply.get("asked")),
                );
            }
            self.changed(&before, &after, from);
        }
        Ok(())
    }

    /// The claims that hold in every store, and what a change covers.
    fn changed(&mut self, before: &Store, after: &Store, now: f64) {
        if before == after {
            return;
        }
        let old = self.judge.store(before, now);
        for (claim, text) in self.judge.store(after, now) {
            if !old.iter().any(|(c, t)| *c == claim && *t == text) {
                let (claim, what) = match claim {
                    Claim::Unique => (format!("unique line {text}"), "it is not true in the store".to_string()),
                    Claim::Always => (format!("always line {text}"), "it is not true in the store".to_string()),
                    // "M2 event.session holds ..."
                    _ => (format!("thing {}", text[3..].split('.').next().unwrap_or_default()), text),
                };
                self.refute(claim, what, NOBODY, String::new);
            }
        }
        for thing in &self.judge.package.things {
            if before[&thing.name] != after[&thing.name] {
                self.cover(format!("thing {}", thing.name));
            }
            for test in thing.always.iter().filter(|_| !after[&thing.name].is_empty()) {
                self.cover(format!("always line {}: {}", thing.name, test.words));
            }
            for unique in &thing.uniques {
                let whole = |h: &&Holds| unique.members.iter().all(|x| !self.judge.key(thing, x, h).is_empty());
                if after[&thing.name].values().filter(whole).count() > 1 {
                    self.cover(format!("unique line {}: unique {}", thing.name, unique.members.join(" ")));
                }
            }
        }
    }

    fn statements(&mut self) -> Result<(), String> {
        for statement in &self.judge.package.statements {
            let reply =
                self.adapter.ask(&Json::of([("do", "statement".into()), ("name", statement.name.as_str().into())]))?;
            let claim = format!("statement {}", statement.name);
            let why = reply.get("why").text().unwrap_or_default().to_string();
            match reply.get("refuted") {
                Json::Bool(true) => self.refute(claim, "the adapter saw what refuted-when says".into(), NOBODY, || why),
                Json::Bool(false) => self.cover(claim),
                _ => {}
            }
        }
        Ok(())
    }

    /// The names of all claims of the package (M16).
    fn claims(&self) -> Vec<String> {
        let package = self.judge.package;
        let mut all = vec!["package".to_string()];
        for flow in &package.flows {
            all.push(format!("flow {}", flow.name));
            for step in &flow.steps {
                all.push(format!("step before {}.{}", flow.name, step.name));
                all.push(format!("step after {}.{}", flow.name, step.name));
            }
            if !flow.ends.is_empty() {
                all.push(format!("end line {}", flow.name));
            }
        }
        for thing in &package.things {
            all.push(format!("thing {}", thing.name));
            all.push(format!("giving {}", thing.name));
            all.extend(
                thing.uniques.iter().map(|u| format!("unique line {}: unique {}", thing.name, u.members.join(" "))),
            );
            all.extend(thing.always.iter().map(|t| format!("always line {}: {}", thing.name, t.words)));
        }
        all.extend(package.platforms.iter().map(|p| format!("platform {}", p.name)));
        for actor in &package.actors {
            if let ActorKind::Person { uses, .. } | ActorKind::Program { uses } = &actor.kind {
                all.extend(uses.iter().map(|u| format!("uses line {} {}", actor.name, u.name)));
            }
        }
        all.extend(package.statements.iter().map(|s| format!("statement {}", s.name)));
        all
    }

    fn report(&self, requests: u64) {
        let refuted: BTreeSet<&String> = self.found.keys().map(|(claim, _, _)| claim).collect();
        let claims = self.claims();
        let open: Vec<&String> = claims.iter().filter(|c| !self.covered.contains_key(*c)).collect();
        println!("REFUTED: {} of {} claims", refuted.len(), claims.len());
        for ((claim, what, by), finding) in &self.found {
            println!("  {claim} | {what} | {by}, {} times", finding.times);
            if !finding.example.is_empty() {
                println!("      first: {}", finding.example);
            }
        }
        let (rest, asked) = (claims.len() - refuted.len() - open.len(), requests - self.skipped);
        println!("\nNOT REFUTED: {rest} claims, with {asked} requests. The adapter skipped {} more.", self.skipped);
        println!("\nNOT CHECKED: {} claims", open.len());
        open.iter().for_each(|claim| println!("  {claim}"));
        println!(
            "\nNOTES. None of these refutes a claim. Many of one kind can mean that the package misses a condition."
        );
        let mut notes: Vec<_> = self.notes.iter().collect();
        notes.sort_by_key(|(text, times)| (std::cmp::Reverse(**times), *text));
        for (text, times) in notes.iter().take(40) {
            println!("  {times} times: {text}");
        }
    }
}

fn show(holds: &Holds) -> String {
    let all = holds.iter().map(|(name, value)| {
        let text: String = value.json().to_string().chars().take(60).collect();
        format!("{name} {text}")
    });
    all.collect::<Vec<_>>().join(", ")
}

/// Without numbers and ids, so that the same answer counts as the same.
fn plain(reply: &str) -> String {
    let id = |w: &str| w.len() > 9 && w.chars().any(|c| c.is_ascii_digit());
    reply.split_whitespace().map(|w| if id(w) { "..." } else { w }).collect::<Vec<_>>().join(" ")
}
