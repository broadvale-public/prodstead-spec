use std::io::Read;
use std::process::ExitCode;

const HELP: &str = "\
check FILE...    Says if each package is valid under prodstead-spec, version 1, draft 7.
                 The file name - reads the package from the standard input.

For each problem it prints the file, the line, the rule and one sentence. FORM means that the text does
not have the form in notation.txt and grammar.txt.
Exit code: 0 all are valid, 1 one or more are not valid, 2 a file cannot be read or no file is given.";

fn main() -> ExitCode {
    let files: Vec<String> = std::env::args().skip(1).collect();
    if files.iter().any(|f| f == "--help" || f == "-h") {
        println!("{HELP}");
        return ExitCode::SUCCESS;
    }
    if files.is_empty() {
        eprintln!("{HELP}");
        return ExitCode::from(2);
    }
    let (mut wrong, mut unread) = (false, false);
    for file in &files {
        let bytes = if file == "-" {
            let mut buffer = Vec::new();
            std::io::stdin().read_to_end(&mut buffer).map(|_| buffer)
        } else {
            std::fs::read(file)
        };
        match bytes {
            Err(error) => {
                eprintln!("{file}: cannot be read: {error}");
                unread = true;
            }
            Ok(bytes) => {
                let problems = prodstead_check::check(&bytes);
                if problems.is_empty() {
                    println!("{file}: valid");
                } else {
                    wrong = true;
                    for p in problems {
                        println!("{file}:{}: {} {}", p.line, p.code, p.message);
                    }
                }
            }
        }
    }
    ExitCode::from(if unread { 2 } else { u8::from(wrong) })
}
