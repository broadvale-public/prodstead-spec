#!/usr/bin/env python3
"""Checks the files that read-repo and write-docs make. It needs only Python 3.

    python3 check_docs.py path/to/repo/.prodstead

- Each place in the code, such as `src/api.ts:42`, must exist.
- In evidence.md, each fact has a place, and the words after the place must stand on that line.
- Each "question 3" must be a question in questions.md.
- Each Mermaid block must have a known start, and none of the mistakes listed below.
It does not know if a sentence is true. Exit code: 0 nothing found, 1 something found, 2 no such folder.
"""
import re
import sys
from pathlib import Path

PLACE = re.compile(r"`([^`\s:|]+):(\d+)(?:-(\d+))?`")
EVIDENCE = re.compile(r"^- .*\| `([^`\s:|]+):(\d+)(?:-(\d+))?` \| (`+) ?(.+?) ?\4\s*$")
KINDS = ("flowchart", "sequenceDiagram", "erDiagram", "stateDiagram-v2")


def one_space(text):
    return " ".join(text.split())


def main(folder):
    folder = Path(folder).resolve()
    if not folder.is_dir():
        print(f"{folder}: no such folder", file=sys.stderr)
        return 2
    repo, cache, found, places, diagrams = folder.parent, {}, [], 0, 0

    def lines_of(name):
        if name not in cache:
            path = (repo / name).resolve()
            inside = path.is_relative_to(repo) and path.is_file()
            cache[name] = path.read_text(encoding="utf-8", errors="replace").splitlines() if inside else None
        return cache[name]

    def look(name, first, last):
        """The lines at a place, or the reason why there are none."""
        first, last = int(first), int(last or first)
        lines = lines_of(name)
        if lines is None:
            return None, f"{name} is not a file of the repo"
        if not 1 <= first <= last <= len(lines):
            return None, f"{name} has {len(lines)} lines, so {first}-{last} is not there"
        return lines[first - 1:last], None

    asked = folder / "questions.md"
    questions = set(re.findall(r"^## (\d+)\.", asked.read_text(encoding="utf-8"), re.M)) if asked.is_file() else set()
    for page in sorted([*folder.rglob("*.md"), *folder.glob("*.package")]):
        shown, block, start, heading = page.relative_to(folder), None, 0, ""
        for number, line in enumerate(page.read_text(encoding="utf-8").splitlines(), 1):
            if line.lstrip().startswith("```"):
                if block is None:
                    block, start = [line.strip()[3:].strip()], number
                else:
                    if block[0] == "mermaid":
                        diagrams += 1
                        found += [f"{shown}:{start + at}: {why}" for at, why in mermaid(block[1:])]
                    block = None
                continue
            if block is not None:
                block.append(line)
                continue
            if line.startswith("## "):
                heading = line[3:].strip()
            for number_of in re.findall(r"\b[Qq]uestion (\d+)\b", line):
                if number_of not in questions:
                    found.append(f"{shown}:{number}: questions.md has no question {number_of}")
            for name, first, last in PLACE.findall(line):
                places += 1
                text, why = look(name, first, last)
                if why:
                    found.append(f"{shown}:{number}: {why}")
                elif not any(part.strip() for part in text):
                    found.append(f"{shown}:{number}: {name}:{first} is an empty line")
            free = heading == "Left out" or line.startswith("- Not found:")
            if page.name == "evidence.md" and line.startswith("- ") and not free:
                match = EVIDENCE.match(line)
                if not match:
                    found.append(f"{shown}:{number}: this is not: - fact | `file:line` | `words from that line`")
                    continue
                name, first, last, _, words = match.groups()
                text, why = look(name, first, last)
                if not why and one_space(words) not in one_space(" ".join(text)):
                    found.append(f"{shown}:{number}: {name}:{first} does not have the words: {words}")
        if block is not None:
            found.append(f"{shown}:{start}: this block does not end")
    for line in found:
        print(line)
    print(f"{places} places and {diagrams} diagrams read, {len(found)} mistakes found")
    return 1 if found else 0


def mermaid(lines):
    """Pairs of a line number in the block and a mistake."""
    body = [(at, line.strip()) for at, line in enumerate(lines, 1) if line.strip() and not line.strip().startswith("%%")]
    if not body:
        return [(0, "an empty diagram")]
    kind = body[0][1].split()[0]
    if kind not in KINDS:
        return [(body[0][0], f'a diagram starts with one of: {", ".join(KINDS)}')]
    out = []
    for at, line in body[1:]:
        if re.match(r"(style|classDef|linkStyle)\b", line):
            out.append((at, "no colours and no styles"))
        if kind == "sequenceDiagram" and re.search(r"[;#]", line):
            out.append((at, "; and # break the words of a sequence"))
        if kind == "flowchart":
            if line.count('"') % 2:
                out.append((at, "a quote does not end"))
            bare = re.sub(r'"[^"]*"', "", line)
            if re.search(r"\w[\[({]+[^\[({\])}\s/\\>]", bare):
                out.append((at, 'words in a box stand in quotes: api["Web server"]'))
            if re.search(r"\|[^|]*[()\[\]{}][^|]*\|", bare):
                out.append((at, "words with brackets on an arrow stand in quotes"))
            if re.match(r"subgraph\s+\w+\s*$", line) is None and re.match(r"subgraph\b", line) and '"' not in line:
                out.append((at, 'the title of a subgraph stands in quotes: subgraph web["The web side"]'))
            if re.search(r"--\s+[^>|\-]*[()\[\]{}][^>|]*\s-->", bare):
                out.append((at, 'words with brackets on an arrow stand in quotes: -->|"yes (ok)"|'))
            if re.match(r"end\s*[\[({-]|.*(-->|---)\s*end$", bare):
                out.append((at, '"end" cannot be an id'))
    pairs = [("subgraph",)] if kind == "flowchart" else [("loop", "alt", "opt", "par", "critical", "break", "rect", "box")]
    if kind in ("flowchart", "sequenceDiagram"):
        opened = sum(line.split()[0] in pairs[0] for _, line in body)
        closed = sum(line == "end" for _, line in body)
        if opened != closed:
            out.append((body[0][0], f'{opened} blocks open and {closed} "end"'))
    return out


if __name__ == "__main__":
    if len(sys.argv) != 2:
        print(__doc__, file=sys.stderr)
        sys.exit(2)
    sys.exit(main(sys.argv[1]))
