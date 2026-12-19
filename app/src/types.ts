export type SpecError = {
  file: string;
  code: string;
  message: string;
};

export class SpecToolError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SpecToolError";
  }
}

export type Verdict = "proven" | "refuted" | "not yet checked";

export type SpecCase = {
  id: string;
  claim: string;
  title: string;
  given: string;
  do: string;
  refuted_when: string;
  checked_by: string;
  threshold?: string;
  hash: string;
};

export type SpecClaim = {
  id: string;
  title: string;
};

export type TestStatus = "passed" | "failed" | "skipped";

export type TestResult = {
  name: string;
  status: TestStatus;
};

export type CaseVerdict = {
  id: string;
  claim: string;
  title: string;
  checker: string;
  verdict: Verdict;
  person?: string;
  reason?: string;
};

export type ClaimVerdictRow = {
  id: string;
  title: string;
  verdict: Verdict;
};

export type VerdictFile = {
  format: string;
  commit: string;
  target: string;
  probe: string;
  today: string;
  cases: CaseVerdict[];
  claims: ClaimVerdictRow[];
};

export const VERDICT_FORMAT = "prodstead-verdicts/1";
