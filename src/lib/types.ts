export type Level = "high" | "some" | "low";

export type SignId =
  | "link"
  | "credentials"
  | "money"
  | "impersonation"
  | "urgency"
  | "reward"
  | "secrecy"
  | "contact"
  | "attachment"
  | "ai";

/** 3 is a strong sign, 1 is common in honest messages too. */
export type Weight = 1 | 2 | 3;

export interface Finding {
  sign: SignId;
  /** The words that triggered this, as offsets into the checked text. */
  start: number;
  end: number;
  why: string;
  weight: Weight;
}

/** One warning sign with every passage that shows it. */
export interface Evidence {
  sign: SignId;
  why: string;
  passages: { start: number; end: number }[];
}

export interface Problem {
  text: string;
  weight: Weight;
}

export interface LinkInfo {
  start: number;
  end: number;
  /** The part of the address that decides who controls the page. */
  site: string;
  problems: Problem[];
}

export interface Report {
  level: Level;
  summary: string;
  text: string;
  evidence: Evidence[];
  links: LinkInfo[];
  steps: string[];
}

/** AI wording for evidence that the rules already found. It never adds findings or changes the level. */
export interface Explanation {
  summary: string;
  /** Same order and length as Report.evidence. */
  evidence: string[];
}
