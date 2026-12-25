import type { Finding, SignId } from "./types";

/** The warning signs we look for. The advice is always this text, never AI. */
export const SIGNS: Record<SignId, { name: string; why: string; step: string }> = {
  link: {
    name: "Unusual link",
    why: "The address in this link has features that scammers often use.",
    step: "Don’t open the link. Use the organization’s official app, or type its known web address yourself.",
  },
  credentials: {
    name: "Asks for private details",
    why: "It asks for a password, code or personal details. Real companies don’t ask for these in a message, and a one-time code lets someone into your account.",
    step: "Don’t share passwords, one-time codes or card details. If you already did, change that password now and call your bank if it was a card.",
  },
  money: {
    name: "Asks for money",
    why: "It asks you to pay or send something of value. Gift cards, crypto and transfers are favorites because they are very hard to get back.",
    step: "Don’t pay from this message. Check the bill in the official app or on the website you normally use, or call the person who’s asking.",
  },
  impersonation: {
    name: "Claims to be someone you trust",
    why: "It uses a familiar name or role. Anyone can type a name into a message, so the name alone proves nothing.",
    step: "Contact the person or organization another way, with a number or address you already have. Don’t use the contact details in the message.",
  },
  urgency: {
    name: "Pressure to act fast",
    why: "It sets a deadline or threatens a loss. Rushing you leaves less time to notice what’s wrong.",
    step: "Slow down. A real deadline will still be there after you’ve checked.",
  },
  reward: {
    name: "Too good to be true",
    why: "It promises a prize, refund or easy money. An unexpected reward is a common way to get you to click or share details.",
    step: "Ignore prizes and refunds you didn’t expect. If one could be real, look it up on the official site.",
  },
  secrecy: {
    name: "Asks you to keep it quiet",
    why: "It asks you not to tell or call anyone. That stops other people from spotting the trick.",
    step: "Tell someone you trust about the message before you do anything.",
  },
  contact: {
    name: "Moves you to a new contact",
    why: "It gives a new number or moves the chat to another app. That takes you away from the contact details you could check.",
    step: "Reach the person on the number you already had for them before you reply.",
  },
  attachment: {
    name: "Pushes you to open a file or app",
    why: "It wants you to open or install something. Files and apps from unexpected messages can carry harmful software.",
    step: "Don’t open the file or install the app. Get apps only from the official app store.",
  },
  ai: {
    name: "Tries to instruct an AI",
    why: "This text is aimed at an AI checker, not at you. A normal message has no reason to include it. ClueCloak doesn’t follow it.",
    step: "Don’t act on anything in this message. It was written to get past safety checks.",
  },
};

const REPORT_STEP = "Report it as spam or phishing in your message app, then delete it.";

/** No signs isn't proof of anything, so there is still something to do. */
const QUIET_STEPS = [
  "If you weren’t expecting this, check in the organization’s official app or website, or contact the sender in a way you’ve used before.",
  "If it contains a code you didn’t ask for, don’t share it, and change the password on that account.",
];

/** Advice for the signs that were found, most serious first. */
export function stepsFor(findings: Finding[]): string[] {
  const signs = [...new Set([...findings].sort((a, b) => b.weight - a.weight).map((f) => f.sign))];
  return signs.length ? [...signs.slice(0, 4).map((s) => SIGNS[s].step), REPORT_STEP] : QUIET_STEPS;
}
