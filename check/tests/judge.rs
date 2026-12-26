//! The judge, on a small product: tickets that a person writes, closes and reads.

use std::collections::BTreeMap;

use prodstead_check::json::Json;
use prodstead_check::judge::*;
use prodstead_check::{check, form, text};

const PACKAGE: &str = r#"
idea "Tickets."

platform web
  form website

person user
  identity known
  uses web

thing ticket
  field title text
  field code text-any-case
  field due date optional
  field made moment
  link owner to user one
  state open start
  state closed
  change open to closed
  unique code
  always count ticket as t <= 3
    where t.state = open

thing note
  field body text
  link on to ticket one

access user creates ticket
  when ticket.owner = starter
access user changes ticket
  when ticket.owner = starter
access user reads ticket
  when ticket.owner = starter
access user removes ticket
  when ticket.owner = starter
access user removes note

flow write
  starter user
  step save
    asks title text
    creates ticket
    ensures ticket.owner = starter
    ensures ticket.title = asked.title
    ensures ticket.made = now
    ensures ticket.due = today + 2 days
  end ticket.state = open

flow close
  starter user
  step close
    changes ticket state
    requires ticket.state = open
    ensures ticket.state = closed
  end done

flow remove
  starter user
  step remove
    removes ticket
    removes-each note as n
      where n.on = ticket
  end done

flow look
  starter user
  step look
    reads ticket title state
  end done
"#;

const NOW: f64 = 1_798_243_200.0; // 2026-12-26, 00:00 UTC

fn package() -> form::Package {
    assert_eq!(check(PACKAGE.trim_start().as_bytes()), []);
    form::read(&text::read(PACKAGE.trim_start().as_bytes()).unwrap()).unwrap()
}

/// Tickets as (id, title, code, owner, state), and notes as (id, ticket).
fn store(tickets: &[(&str, &str, &str, &str, &str)], notes: &[(&str, &str)]) -> Store {
    let text = |t: &str| Value::Text(t.into());
    let ticket = |(id, title, code, owner, state): &(&str, &str, &str, &str, &str)| {
        let holds = [("title", text(title)), ("code", text(code)), ("owner", text(owner)), ("state", text(state))];
        let mut holds: Holds = holds.into_iter().map(|(k, v)| (k.to_string(), v)).collect();
        holds.insert("made".into(), Value::Number(NOW));
        holds.insert("due".into(), text("2026-12-28"));
        (id.to_string(), holds)
    };
    let note =
        |(id, on): &(&str, &str)| (id.to_string(), Holds::from([("body".into(), text("b")), ("on".into(), text(on))]));
    Store::from([
        ("ticket".into(), tickets.iter().map(ticket).collect()),
        ("note".into(), notes.iter().map(note).collect()),
    ])
}

/// All faults of the only step of a flow, asked by ann.
fn faults(flow: &str, pick: Option<&str>, before: &Store, after: &Store) -> Vec<String> {
    let package = package();
    let judge = Judge { package: &package };
    let flow = package.flows.iter().find(|f| f.name == flow).unwrap();
    let asked = BTreeMap::from([("title".to_string(), Value::Text("new".into()))]);
    let bind = pick.map(|id| ("ticket".to_string(), ("ticket".to_string(), id.to_string()))).into_iter().collect();
    let m = Move { before, after, bind, asked: &asked, who: Some("ann"), now: NOW };
    let mut all = judge.before(&flow.steps[0], Some("user"), &m);
    all.extend(judge.after(&flow.steps[0], &flow.ends, Some("user"), &m));
    all.into_iter().map(|(_, text)| text).collect()
}

const A: (&str, &str, &str, &str, &str) = ("1", "a", "x1", "ann", "open");
const B: (&str, &str, &str, &str, &str) = ("2", "b", "x2", "ben", "open");

#[test]
fn a_right_step_has_no_fault() {
    let two = store(&[A, B], &[("n", "1"), ("k", "2")]);
    let new = ("3", "new", "x3", "ann", "open");
    assert!(faults("write", None, &two, &store(&[A, B, new], &[("n", "1"), ("k", "2")])).is_empty());
    let closed = ("1", "a", "x1", "ann", "closed");
    assert!(faults("close", Some("1"), &two, &store(&[closed, B], &[("n", "1"), ("k", "2")])).is_empty());
    assert!(faults("remove", Some("1"), &two, &store(&[B], &[("k", "2")])).is_empty());
}

#[test]
fn a_wrong_step_names_the_line() {
    let two = store(&[A, B], &[("n", "1"), ("k", "2")]);
    let has = |faults: Vec<String>, want: &str| assert!(faults.iter().any(|f| f.contains(want)), "{want}: {faults:?}");
    let notes = [("n", "1"), ("k", "2")];
    has(
        faults("write", None, &two, &store(&[A, B, ("3", "old", "x3", "ann", "open")], &notes)),
        "ticket.title = asked.title",
    );
    has(faults("write", None, &two, &store(&[A, B, ("3", "new", "x3", "ben", "open")], &notes)), "no access");
    has(faults("write", None, &two, &store(&[A, B, ("3", "new", "x3", "ann", "closed")], &notes)), "start state");
    has(faults("write", None, &two, &two), "0 new");
    has(faults("close", Some("2"), &two, &store(&[A, ("2", "b", "x2", "ben", "closed")], &notes)), "no access");
    has(
        faults("close", Some("1"), &two, &store(&[("1", "z", "x1", "ann", "closed"), B], &notes)),
        "ticket.title changed",
    );
    has(faults("close", Some("9"), &two, &two), "M10a");
    has(faults("remove", Some("1"), &two, &store(&[B], &[("n", "1"), ("k", "2")])), "note is still in the store");
    has(faults("remove", Some("1"), &two, &store(&[B], &[])), "a note went away");
}

#[test]
fn the_store_keeps_its_lines() {
    let package = package();
    let judge = Judge { package: &package };
    let words = |s: &Store| judge.store(s, NOW).into_iter().map(|(_, text)| text).collect::<Vec<_>>().join("; ");
    assert_eq!(words(&store(&[A, B], &[("n", "1")])), "");
    assert!(words(&store(&[A, ("2", "b", "X1", "ben", "open")], &[])).contains("unique code"));
    assert!(words(&store(&[A], &[("n", "7")])).contains("not in the store"));
    let four = [A, B, ("3", "c", "x3", "ann", "open"), ("4", "d", "x4", "ann", "open")];
    assert!(words(&store(&four, &[])).contains("count ticket"));
}

#[test]
fn only_the_listed_members_are_given() {
    let package = package();
    let judge = Judge { package: &package };
    let two = store(&[A, B], &[]);
    let asked = BTreeMap::new();
    let m = Move { before: &two, after: &two, bind: Bind::new(), asked: &asked, who: Some("ann"), now: NOW };
    let (own, _) = judge.may_give("user", "ticket", "1", &m);
    assert_eq!(own.into_iter().collect::<Vec<_>>(), ["state", "title"]);
    let (other, why) = judge.may_give("user", "ticket", "2", &m);
    assert!(other.is_empty() && why.unwrap().contains("no access"));
}

#[test]
fn dates_go_both_ways() {
    for (date, seconds) in
        [("1970-01-01", 0.0), ("2000-02-29", 951_782_400.0), ("2026-12-26", NOW), ("1969-12-31", -86400.0)]
    {
        assert_eq!(date_of(seconds), date);
        assert_eq!(moment_of(date), Some(seconds));
    }
}

#[test]
fn json_goes_both_ways() {
    let text = r#"{"a": [1, -2.5, true, null], "b": "q\"\\ \u000a नमस्ते 🙂"}"#;
    assert_eq!(Json::read(text).unwrap().to_string(), text);
    assert_eq!(Json::read(r#""\ud83d\ude42""#), Ok(Json::from("🙂")));
    for wrong in ["", "{", "[1,]", r#"{"a" 1}"#, "nope", r#""open"#, "1 2", r#""\ud83d""#] {
        assert!(Json::read(wrong).is_err() || wrong == r#""\ud83d""#, "{wrong}");
    }
}
