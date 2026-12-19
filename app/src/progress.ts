import { existsSync } from "node:fs";
import path from "node:path";
import { readSpec, specDirectory } from "./cases.js";
import { readYaml } from "./load.js";
import type { SpecCase, Verdict } from "./types.js";
import { asArray, embed, isMap } from "./util.js";
import { claimVerdict } from "./verdict.js";

export type ProgressStory = {
  id: string;
  milestone: string;
  claim: string;
  title: string;
  build: string[];
  done: boolean;
};

export type ProgressCase = { id: string; verdict: Verdict };

export type ProgressClaim = {
  id: string;
  title: string;
  verdict: Verdict;
  cases: ProgressCase[];
};

export type ProgressMilestone = { id: string; done: number; total: number };

export type ProgressFreshness = "current" | "missing" | "other" | "no-git";

export type ProgressResult = {
  freshness: ProgressFreshness;
  delivery: boolean;
  stories: ProgressStory[];
  nextStory: ProgressStory | null;
  claims: ProgressClaim[];
  nextClaim: ProgressClaim | null;
  milestones: ProgressMilestone[];
};

export type ProgressInput = {
  dir: string;
  verdictText: string | null;
  commit: string | null;
};

// Reads the spec. The verdict text is the file contents, or null when the file is absent.
// commit is null when git rev-parse fails. The function writes nothing.
export function progress(input: ProgressInput): ProgressResult {
  const specDir = specDirectory(input.dir);
  const spec = readSpec(specDir);
  const loaded = loadVerdict(input.verdictText);
  const freshness = fresh(loaded, input.commit);
  const useFile = freshness === "current" || freshness === "no-git";
  const byId = new Map<string, Verdict>();
  if (useFile && loaded !== null) {
    for (const row of loaded.cases) {
      if (row.verdict === "proven" || row.verdict === "refuted" || row.verdict === "not yet checked") {
        byId.set(row.id, row.verdict);
      }
    }
  }
  const verdictOf = (id: string): Verdict => (useFile ? byId.get(id) ?? "not yet checked" : "not yet checked");
  const claims = spec.claims.map((claim) => {
    const rows = spec.cases.filter((item) => item.claim === claim.id);
    const cases = rows.map((item) => ({ id: item.id, verdict: verdictOf(item.id) }));
    return { id: claim.id, title: claim.title, verdict: claimVerdict(cases.map((item) => item.verdict)), cases };
  });
  const delivery = existsSync(path.join(specDir, "milestones"));
  const read = delivery ? readStories(specDir) : { stories: [], milestones: [] };
  const stories = read.stories.map((story) => ({
    ...story,
    done: done(story.claim, spec.cases, verdictOf),
  }));
  const milestones = read.milestones.map((id) => {
    const rows = stories.filter((story) => story.milestone === id);
    return { id, total: rows.length, done: rows.filter((story) => story.done).length };
  });
  return {
    freshness,
    delivery,
    stories,
    nextStory: stories.find((story) => !story.done) ?? null,
    claims,
    nextClaim: claims.find((claim) => claim.verdict !== "proven") ?? null,
    milestones,
  };
}

export function formatNext(result: ProgressResult): string {
  const lines = notes(result);
  if (result.delivery) {
    const story = result.nextStory;
    if (story === null) {
      lines.push("every story is done");
    } else {
      lines.push(`next: ${story.id}`);
      lines.push(`claim: ${story.claim}`);
      lines.push("build:");
      for (const step of story.build) lines.push(`- ${step}`);
      lines.push("cases:");
      const claim = result.claims.find((item) => item.id === story.claim);
      for (const row of claim?.cases ?? []) lines.push(`- ${row.id} ${row.verdict}`);
    }
  } else if (result.nextClaim === null) {
    lines.push("every claim is proven");
  } else {
    lines.push(`next: ${result.nextClaim.id}`);
    lines.push("cases:");
    for (const row of result.nextClaim.cases) lines.push(`- ${row.id} ${row.verdict}`);
  }
  return `${lines.join("\n")}\n`;
}

export function formatStatus(result: ProgressResult): string {
  const lines = notes(result);
  for (const milestone of result.milestones) {
    lines.push(`${milestone.id}: ${milestone.done} of ${milestone.total} stories done`);
  }
  const counts = { proven: 0, refuted: 0, "not yet checked": 0 };
  for (const claim of result.claims) counts[claim.verdict] += 1;
  lines.push(`claims: ${counts.proven} proven, ${counts.refuted} refuted, ${counts["not yet checked"]} not yet checked`);
  return `${lines.join("\n")}\n`;
}

function notes(result: ProgressResult): string[] {
  if (result.freshness === "missing") return ["no verdict file was found"];
  if (result.freshness === "other") return ["verdicts are from another commit"];
  if (result.freshness === "no-git") return ["no git repo, so the verdict file is taken as current"];
  return [];
}

function done(claim: string, cases: SpecCase[], verdictOf: (id: string) => Verdict): boolean {
  const rows = cases.filter((item) => item.claim === claim);
  return rows.length > 0 && rows.every((item) => verdictOf(item.id) === "proven");
}

type LoadedVerdict = { commit: string; cases: Array<{ id: string; verdict: string }> };

function loadVerdict(text: string | null): LoadedVerdict | null {
  if (text === null) return null;
  let doc: unknown;
  try {
    doc = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isMap(doc)) return null;
  const cases: LoadedVerdict["cases"] = [];
  for (const row of asArray(doc.cases)) {
    if (!isMap(row)) continue;
    cases.push({ id: embed(row.id), verdict: embed(row.verdict) });
  }
  return { commit: embed(doc.commit), cases };
}

function fresh(loaded: LoadedVerdict | null, commit: string | null): ProgressFreshness {
  if (loaded === null) return "missing";
  if (commit === null || commit === "") return "no-git";
  if (loaded.commit !== commit) return "other";
  return "current";
}

type StorySeed = Omit<ProgressStory, "done">;

function readStories(specDir: string): { stories: StorySeed[]; milestones: string[] } {
  const indexPath = path.join(specDir, "milestones", "index.yaml");
  if (!existsSync(indexPath)) return { stories: [], milestones: [] };
  const index = readYaml(indexPath);
  if (!isMap(index)) return { stories: [], milestones: [] };
  const stories: StorySeed[] = [];
  const milestones: string[] = [];
  for (const entry of asArray(index.order)) {
    if (!isMap(entry)) continue;
    const milestonePath = path.join(specDir, "milestones", embed(entry.file));
    if (!existsSync(milestonePath)) continue;
    const milestone = readYaml(milestonePath);
    if (!isMap(milestone)) continue;
    const mid = embed(milestone.id) || embed(entry.id);
    milestones.push(mid);
    for (const epicEntry of asArray(milestone.epics)) {
      if (!isMap(epicEntry)) continue;
      const epicPath = path.join(specDir, "milestones", mid, embed(epicEntry.file));
      if (!existsSync(epicPath)) continue;
      const epic = readYaml(epicPath);
      if (!isMap(epic)) continue;
      for (const pointer of asArray(epic.stories)) {
        if (!isMap(pointer)) continue;
        const storyPath = path.join(path.dirname(epicPath), embed(pointer.file));
        const story = existsSync(storyPath) ? readYaml(storyPath) : null;
        const row = isMap(story) ? story : {};
        stories.push({
          id: embed(row.id) || embed(pointer.id),
          milestone: mid,
          claim: embed(row.claim),
          title: embed(row.title),
          build: asArray(row.build).map((item) => embed(item)).filter((item) => item !== ""),
        });
      }
    }
  }
  return { stories, milestones };
}
