//! Every file in examples/right and every package in samples is valid. Every file in examples/wrong fails only what its name says.

use std::collections::BTreeSet;
use std::path::PathBuf;

fn packages(folder: &str) -> Vec<(String, Vec<u8>)> {
    let folder = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../examples").join(folder);
    let files: Vec<_> = std::fs::read_dir(folder)
        .unwrap()
        .map(|entry| entry.unwrap())
        .map(|entry| (entry.file_name().into_string().unwrap(), std::fs::read(entry.path()).unwrap()))
        .collect();
    assert!(!files.is_empty());
    files
}

#[test]
fn right_examples_are_valid() {
    for (name, bytes) in packages("right") {
        assert_eq!(prodstead_check::check(&bytes), [], "{name}");
    }
}

#[test]
fn samples_are_valid() {
    let folder = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../samples");
    let mut count = 0;
    for entry in std::fs::read_dir(folder).unwrap() {
        let file = entry.unwrap().path().join("product.package");
        let bytes = std::fs::read(&file).unwrap();
        assert_eq!(prodstead_check::check(&bytes), [], "{}", file.display());
        count += 1;
    }
    assert!(count > 0);
}

#[test]
fn wrong_examples_fail_only_their_rule() {
    for (name, bytes) in packages("wrong") {
        let first = name.split('-').next().unwrap();
        let want = match first.strip_prefix('r') {
            Some(number) => format!("R{}", number.parse::<u32>().unwrap()),
            None => first.to_uppercase(),
        };
        let problems = prodstead_check::check(&bytes);
        let got: BTreeSet<String> = problems.iter().map(|p| p.code.to_string()).collect();
        assert_eq!(got, BTreeSet::from([want]), "{name}: {problems:?}");
    }
}
