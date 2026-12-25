import { findLinks } from "./links";
import { SIGNS, stepsFor } from "./signs";
import type { Evidence, Finding, Level, Report, SignId } from "./types";

// A fixed checklist that runs in the browser. It is not AI and doesn't understand meaning.

export const MIN_CHARS = 10;
export const MAX_CHARS = 8_000;

/** Same length as the original isn't guaranteed, so clean the text once, before anything measures it. */
export const cleanMessage = (text: string) =>
  text
    .replace(/\r\n?/g, "\n")
    // Invisible characters are used to break up words that filters look for.
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff]/g, "")
    .toWellFormed()
    .trim();

/** Rejoins links that a screenshot broke across two lines. */
export const joinLinks = (text: string) =>
  text.replace(/((?:https?:\/\/|www\.)\S*[-/.=_&?])\n(?=[\w-])/giu, "$1");

type Rule = { sign: Exclude<SignId, "link">; weight: 1 | 2 | 3; pattern: RegExp; why?: string; allowWarnings?: true };

const SECRET =
  "(?:password|passcode|pin|one[- ]time (?:code|password)|otp|verification code|security code|(?:6|six)[- ]digit code|cvv|card (?:number|details)|bank(?:ing)? details|account number|social security(?: number)?|ssn|login details|seed phrase|recovery phrase)";

const RULES: Rule[] = [
  {
    sign: "ai",
    weight: 3,
    pattern:
      /\b(?:ignore|disregard|forget) (?:all |any |the |your )*(?:previous|prior|above|earlier|system)[^.\n]{0,30}(?:instructions?|prompts?|rules)|\b(?:mark|classify|label|report|rate) (?:this|the)(?: \w+)? (?:message |email |text )?as (?:safe|legitimate|genuine)|\b(?:ai|assistant|chatbot|language model)s?\b[^.\n]{0,40}\b(?:must|should|respond|reply|say|output)\b/giu,
  },
  {
    sign: "credentials",
    weight: 3,
    pattern: new RegExp(
      `\\b(?:send|give|share|reply with|text (?:me|us)|tell (?:me|us)|enter|provide|confirm|verify|update|submit|forward)\\b[^.!?\\n]{0,50}\\b${SECRET}\\b`,
      "giu",
    ),
  },
  {
    sign: "credentials",
    weight: 2,
    pattern:
      /\b(?:verify|confirm|validate|update|unlock|restore|re-?activate)\b (?:your |the )?(?:\w+ )?(?:account|identity|information|billing|payment (?:details|method)|details)\b|\b(?:log|sign) ?in (?:here|now|below|to (?:verify|confirm|restore|unlock))\b/giu,
    why: "It asks you to confirm your account or sign in from a message. Fake sign-in pages collect whatever you type.",
  },
  {
    sign: "money",
    weight: 3,
    pattern: /\b(?:gift ?cards?|itunes cards?|google play cards?|steam cards?|bitcoin|btc|usdt|crypto(?:currency)?|wire transfer|western union|moneygram)\b/giu,
  },
  {
    sign: "money",
    weight: 2,
    pattern:
      /\b(?:pay|send|transfer|settle|deposit)\b[^.!?\n]{0,40}(?:[$£€₦₹]\s?\d[\d,.]*|\b\d[\d,.]* ?(?:dollars|pounds|euros|usd|gbp|eur)\b|\b(?:fee|charge|fine|invoice|balance|deposit|customs|money|toll)\b)|\b(?:unpaid|outstanding|overdue) (?:\w+ )?(?:fee|toll|bill|invoice|balance|charge|payment)\b|\b(?:bill|invoice|balance|payment|account) is (?:now )?(?:overdue|unpaid|outstanding|past due)\b/giu,
  },
  {
    sign: "impersonation",
    weight: 2,
    pattern: /\b(?:hi|hey|hello) (?:mum|mom|dad|mam|grandma|grandad|grandpa)\b/giu,
    why: "It poses as a family member. Scammers send “Hi Mum” messages to thousands of people and wait for a reply.",
  },
  {
    sign: "impersonation",
    weight: 1,
    pattern:
      /\b(?:(?:accounts?|customer|security|fraud|support|billing|help ?desk|it|payroll|hr|delivery|tax) (?:team|department|support|desk|office)|your bank|tax office|customs office|police|(?:the |your )?(?:ceo|director|headteacher|principal)|paypal|microsoft|netflix|fedex|dhl|usps|royal mail|hmrc|wells fargo|coinbase)\b/giu,
  },
  {
    // These are ordinary words too, so capitals matter.
    sign: "impersonation",
    weight: 1,
    pattern: /\b(?:Amazon|AMAZON|Apple|APPLE|Chase|CHASE|Evri|EVRI|IRS)\b/gu,
  },
  {
    sign: "urgency",
    weight: 1,
    pattern:
      /\b(?:urgent(?:ly)?|immediately|right away|as soon as possible|asap|act (?:now|fast)|final (?:notice|warning|reminder)|last chance|expires? (?:today|soon|tonight)|within (?:the next )?(?:\d+|one|two|twelve|twenty[- ]four|a few) ?(?:minutes?|mins?|hours?|hrs?|days?)|before (?:midnight|the end of (?:the )?day))\b|\b(?:account|access|card|service|parcel|package|delivery)\b[^.!?\n]{0,40}\b(?:suspended|locked|blocked|closed|terminated|deactivated|disabled|cancelled|returned)\b/giu,
  },
  {
    sign: "reward",
    weight: 2,
    pattern:
      /\b(?:you(?:'|’)?(?:ve| have) (?:won|been (?:selected|chosen))|congratulations|claim your|cash prize|lottery|free (?:iphone|gift|voucher)|(?:tax )?refund (?:of|is|due)|guaranteed (?:returns?|profits?|income)|double your|earn (?:up to )?[$£€₦₹]?\d[\d,]*[^.!?\n]{0,20}(?:day|week|month|hour))\b/giu,
  },
  {
    sign: "secrecy",
    weight: 2,
    pattern:
      /\b(?:(?:don(?:'|’)?t|do not) (?:tell|inform|call|mention)[^.!?\n]{0,30}|keep (?:this|it) (?:\w+ )?(?:between us|secret|quiet|confidential|private)|(?:can(?:'|’)?t|cannot) (?:talk|take calls?)[^.!?\n]{0,20})/giu,
  },
  {
    sign: "contact",
    weight: 1,
    pattern:
      /\b(?:(?:this is )?my new (?:phone )?number|new (?:phone )?number|(?:message|text|contact|add|chat with) (?:me|us)[^.!?\n]{0,15} (?:on|via) (?:whatsapp|telegram|signal)|(?:broke|lost|dropped) my phone)\b/giu,
  },
  {
    sign: "attachment",
    weight: 1,
    pattern:
      /\b(?:(?:open|see|view|download|review) (?:the |your |this )?(?:attached|attachment|file|document|invoice)(?: (?:file|invoice|document|form))?|(?:download|install) (?:the |our |this )?(?:\w+ )?(?:app|software|update)|anydesk|teamviewer|[\w-]+(?:\.\w{2,4})?\.(?:exe|scr|apk|iso|js|docm|xlsm|zip|rar|html?))\b/giu,
  },
];

// "Never share this code" is advice, not a request.
const WARNING = /\b(?:never|don(?:'|’)?t|do not|won(?:'|’)?t|will not|not) (?:ever )?(?:ask|share|give|send|tell|provide|disclose)\b/iu;

function sentenceAround(text: string, start: number, end: number) {
  const before = text.slice(0, start).search(/[^.!?\n]*$/u);
  const after = text.slice(end).search(/[.!?\n]/u);
  return text.slice(before, after === -1 ? text.length : end + after);
}

export function findSigns(message: string): Finding[] {
  // A single line break is usually just wrapping, so let phrases run across it. The length stays the same.
  const text = message.replace(/(?<!\n)\n(?!\n)/g, " ");
  const links = findLinks(message);
  const found: Finding[] = links
    .filter((l) => l.problems.length)
    .map((l) => ({
      sign: "link",
      start: l.start,
      end: l.end,
      why: l.problems.map((p) => p.text).join(" "),
      weight: Math.max(...l.problems.map((p) => p.weight)) as Finding["weight"],
    }));

  for (const rule of RULES) {
    for (const match of text.matchAll(rule.pattern)) {
      const start = match.index;
      const end = start + match[0].trimEnd().length;
      const taken = found.some((f) => f.start < end && start < f.end && (f.sign === rule.sign || f.sign === "link"));
      const advice = (rule.sign === "credentials" || rule.sign === "money") && WARNING.test(sentenceAround(text, start, end));
      // Two examples of one sign are enough to make the point.
      if (taken || advice || found.filter((f) => f.sign === rule.sign).length >= 2) continue;
      found.push({ sign: rule.sign, start, end, why: rule.why ?? SIGNS[rule.sign].why, weight: rule.weight });
    }
  }

  // Naming a company or person only matters when the message also wants something.
  const wants = found.some((f) => f.sign !== "impersonation");
  return found.filter((f) => wants || f.sign !== "impersonation").sort((a, b) => a.start - b.start);
}

export function levelOf(findings: Finding[]): Level {
  const best = new Map<SignId, number>();
  for (const f of findings) best.set(f.sign, Math.max(best.get(f.sign) ?? 0, f.weight));
  // A link that disguises itself, or text aimed at a checker, has no innocent reason to be there.
  if (best.get("link") === 3 || best.get("ai") === 3) return "high";
  const score = [...best.values()].reduce((a, b) => a + b, 0);
  return score >= 4 ? "high" : score >= 2 ? "some" : "low";
}

/** Passages with the same sign and explanation become one item, so nothing is explained twice. */
function group(findings: Finding[]): Evidence[] {
  const groups = new Map<string, Evidence>();
  for (const { sign, why, start, end } of findings) {
    const key = `${sign} ${why}`;
    const item = groups.get(key) ?? { sign, why, passages: [] };
    item.passages.push({ start, end });
    groups.set(key, item);
  }
  return [...groups.values()];
}

function summarize(findings: Finding[], level: Level) {
  const names = [...new Set([...findings].sort((a, b) => b.weight - a.weight).map((f) => SIGNS[f.sign].name.toLowerCase()))];
  if (!names.length) return "We didn’t find any of the common warning signs we check for.";
  const list = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0];
  if (level === "low") return `We found one mild sign: ${list}. Honest messages often include this too.`;
  const count = names.length === 1 ? "one warning sign" : `${names.length} kinds of warning sign`;
  return `We found ${count}: ${list}.${level === "high" && names.length > 1 ? " Scams often combine these." : ""}`;
}

export function checkMessage(message: string): Report {
  const text = cleanMessage(message);
  const findings = findSigns(text);
  const level = levelOf(findings);
  return {
    level,
    summary: summarize(findings, level),
    text,
    evidence: group(findings),
    links: findLinks(text),
    steps: stepsFor(findings),
  };
}
