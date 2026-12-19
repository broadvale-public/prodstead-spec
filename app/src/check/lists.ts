// House lists from the notice-board example. checkDocument uses these.
// check still reads names.cases and names.bets from the spec in this format version.

export const builtInCheckedBy = ["verifier", "probe", "build"];

export const builtInVagueWords = [
  "fast",
  "faster",
  "slow",
  "slower",
  "quick",
  "quickly",
  "easy",
  "easily",
  "simple",
  "clear",
  "clearly",
  "proper",
  "properly",
  "correct",
  "correctly",
  "reasonable",
  "appropriate",
  "good",
  "bad",
  "nice",
  "intuitive",
  "seamless",
  "robust",
  "efficient",
  "smooth",
  "soon",
  "user-friendly",
];

export const builtInBetSources = ["records", "telemetry", "analytics", "audit"];

// A list with none of the built-in words adds words. A list that repeats some
// built-in words and drops others is a removal. An entry "-word" is a removal.
export function mergeListedWords(
  builtIn: readonly string[],
  listed: readonly string[],
): { words: string[]; removed: string[] } {
  const base = builtIn.map((word) => word.toLowerCase());
  const extras: string[] = [];
  const removed: string[] = [];
  const seen = new Set<string>();
  for (const raw of listed) {
    const word = raw.trim().toLowerCase();
    if (word === "") continue;
    if (word.startsWith("-") && word.length > 1) {
      const dropped = word.slice(1);
      if (!removed.includes(dropped)) removed.push(dropped);
      continue;
    }
    if (base.includes(word)) seen.add(word);
    else if (!extras.includes(word)) extras.push(word);
  }
  if (seen.size > 0) {
    for (const word of base) {
      if (!seen.has(word) && !removed.includes(word)) removed.push(word);
    }
  }
  const words = [...base];
  for (const word of extras) {
    if (!words.includes(word)) words.push(word);
  }
  return { words, removed };
}
