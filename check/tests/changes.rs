//! One change in a right example, and the rules that the package then fails. "" means that it is still valid.

use std::collections::BTreeSet;

#[rustfmt::skip]
const CHANGES: &[(&str, &str, &str, &str)] = &[
    ("bookings", "where b.from < booking.until", "where b.from < booking.note", "R11"),
    ("bookings", "count-other booking as b = 0", "count booking as b = 0", ""),
    ("bookings", "count-other booking as b = 0", "count-other booking as room = 0", "R1 R3 R9"),
    ("bookings", "count-other booking as b = 0", "count-other room as b = 0", "R9 R3 R3 R3"),
    ("bookings", "always booking.from < booking.until", "always booking.from < now", "R13"),
    ("bookings", "until <= booking.from + 4 hours", "until <= booking.from + 4", "R11"),
    ("bookings", "until <= booking.from + 4 hours", "until <= booking.from + 4 weeks", "FORM"),
    ("bookings", "until <= booking.from + 4 hours", "until - booking.from <= 4 hours", "FORM"),
    ("bookings", "requires asked.start > now\n", "requires asked.begin > now\n", "R3"),
    ("bookings", "  unique title", "  unique title title", "R26"),
    ("bookings", "booking.from = asked.start", "booking.from = asked.length", "R11"),
    ("bookings", "asks sure yes-or-no", "asks sure yes-or-no optional", ""),
    ("bookings", "requires asked.sure = yes", "requires asked.sure = nothing", "R11"),
    ("bookings", "requires booking.from > now + 1 hours", "requires booking.note = nothing", ""),
    ("bookings", "requires booking.from > now + 1 hours", "requires booking.note < nothing", "R11"),
    ("bookings", "requires booking.from > now + 1 hours", "requires booking.room-booked.open = yes", ""),
    ("bookings", "requires booking.from > now + 1 hours", "requires booking.note.open = yes", "R10"),
    ("bookings", "access keeper removes booking\n", "", "R23"),
    ("bookings", "where b.room-booked = room\n    requires asked.sure", "where b.by = starter\n    requires asked.sure", "R12"),
    ("meals", "where m.state = planned", "where m.portions = 1", "R20"),
    ("meals", "ensures m.state = closed", "ensures m.state = skipped", ""),
    ("meals", "ensures m.state = closed", "ensures m.portions = 1\n      ensures m.state = closed", "R18"),
    ("meals", "changes-each meal as m state", "asks x text\n    changes-each meal as m state", "R13"),
    ("meals", "changes-each meal as m state", "changes-each meal as m state nose", "R19"),
    ("meals", "changes-each meal as m state", "once\n    changes-each meal as m state", "R21"),
    ("shared-costs", "requires expense.paid-by = starter\n    ensures trip.spent = before trip.spent - before expense.amount", "requires expense.paid-by = starter\n    ensures trip.spent = before trip.spent - expense.amount", "R16"),
    ("shared-costs", "before trip.spent + expense.amount", "before trip.spent + before expense.amount", "R13"),
    ("shared-costs", "before trip.spent + expense.amount", "before trip.spent + expense.amount + 1", "FORM"),
    ("shared-costs", "sum share as s of part", "sum share as s of owed-by", "R11"),
    ("shared-costs", "sum share as s of part", "sum share as s of parts", "R3"),
    ("shared-costs", "link paid-by to friend one\n  always", "link paid-by to friend one-or-none\n  always", ""),
    ("shared-costs", "s.expense-of.trip-of = trip\n  end done\n\nflow take", "s.expense-of.amount.x = trip\n  end done\n\nflow take", "R10"),
    ("one-time-secret", "reads secret words\n    removes", "reads secret words\n    creates secret\n    removes", "R14 R16 R23"),
    ("one-time-secret", "identity not-known", "identity signed-in", "FORM"),
    ("stock", "when item.on-order = no", "when count reorder as r = 0\n    where r.what = item", ""),
    ("stock", "when item.on-order = no", "when count reorder as r = 0\n    where r.what = reorder", "R11 R5"),
    ("stock", "when item.in-stock < item.lowest\n  when item.on-order = no", "when count item as i = 0", "R5"),
    ("smallest", "step save", "step save\n    where note.body = \"\"", "FORM"),
    ("bookings", "    reads room\n", "    finds room\n", ""),
    ("bookings", "    reads room\n", "    finds room\n    reads room\n", "R14"),
    ("bookings", "    reads room\n", "    reads room title\n", ""),
    ("bookings", "    reads room\n", "    reads room nose\n", "R19"),
    ("bookings", "    reads room\n", "    finds rooms\n", "R3 R16"),
    ("bookings", "requires asked.sure = yes", "requires asked.sure = yes\n    changes-each booking as c note\n      where c.until < now", "R23"),
    ("stock", "requires reorder.what = item", "requires reorder.state = item.title", "R11 R20"),
    ("stock", "requires reorder.what = item", "requires reorder.what.title = \"X\"", ""),
    ("meals", "ensures m.state = closed", "ensures m.state = before m.state", "R20"),
    ("one-time-secret", "reads secret code", "reads secret code expires", ""),
    ("one-time-secret", "access sender reads secret\n", "", "R23"),
    ("bookings", "  field note text optional", "  field note text optional\n  field note text", "R2"),
    ("bookings", "    asks length span", "    asks length span\n    asks length span", "R2"),
    ("support-agent", "  item late", "  item angry", "R2"),
    ("stock", "state ordered start", "state ordered", "R6"),
    ("stock", "change ordered to arrived", "change ordered to ordered", "R7 R20"),
    ("stock", "link shop to shop-system one", "link shop to low-stock one", "R8 R12"),
    ("stock", "    creates reorder", "    creates reorder\n    removes item", "R14 R16"),
    ("one-time-secret", "    requires secret.code = asked.code\n", "    requires secret.code = asked.code\n  step again\n    reads secret\n", "R17"),
    ("shared-costs", "access friend creates expense\n  when expense.paid-by = starter", "access friend creates expense\n  when trip.owner = starter", "R22"),
    ("support-agent", "pass 3", "pass 4", "R24"),
    ("support-agent", "pass 3", "pass 2.5", "R24"),
    ("support-agent", "item late \"My order came two hours late.\"", "item late", "R24"),
    ("support-agent", "about answer", "about ask", "R25"),
    ("smallest", "starter writer", "starter someone", "R3 R4"),
    ("smallest", "thing note", "thing writer", "R1 R3"),
    ("smallest", "platform web", "platform  web", "FORM"),
    ("smallest", "  uses web", "   uses web", "FORM"),
    ("smallest", "step save\n    creates note", "step save\n      creates note", "FORM"),
    ("smallest", "end done", "end done\n  end note.body = \"\"", "FORM"),
];

#[test]
fn a_change_fails_the_right_rules() {
    for (file, old, new, want) in CHANGES {
        let path = format!("{}/../examples/right/{file}.package", env!("CARGO_MANIFEST_DIR"));
        let text = std::fs::read_to_string(path).unwrap();
        assert!(text.contains(old), "{file}: {old}");
        let problems = prodstead_check::check(text.replacen(old, new, 1).as_bytes());
        let got: BTreeSet<&str> = problems.iter().map(|p| p.code).collect();
        assert_eq!(got, want.split(' ').filter(|w| !w.is_empty()).collect(), "{file}: {new}\n{problems:#?}");
    }
}

/// Three examples, cut at every byte. The tool must answer and never stop with a panic.
#[test]
fn a_cut_package_gives_an_answer() {
    for name in ["shared-costs", "bookings", "support-agent"] {
        let bytes = std::fs::read(format!("{}/../examples/right/{name}.package", env!("CARGO_MANIFEST_DIR"))).unwrap();
        for end in 0..bytes.len() {
            prodstead_check::check(&bytes[..end]);
        }
    }
    assert!(!prodstead_check::check(b"").is_empty());
    assert!(!prodstead_check::check(b"idea \"\xff\"").is_empty());
}
