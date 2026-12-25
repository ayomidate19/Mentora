import type { SignId } from "./types";

export interface Line {
  text: string;
  /** Set when the line is a warning sign. */
  sign?: SignId;
  why: string;
}

export interface Lesson {
  id: string;
  channel: "Text message" | "Email" | "Chat";
  from: string;
  situation: string;
  lines: Line[];
  takeaway: string;
}

// Everything here is invented. Addresses use endings that are reserved and can't belong to anyone.
export const LESSONS: Lesson[] = [
  {
    id: "parcel",
    channel: "Text message",
    from: "ParcelPoint",
    situation: "You’re expecting a parcel this week.",
    lines: [
      { text: "Hello, we tried to deliver your parcel today.", why: "Ordinary. Couriers do send texts like this." },
      { text: "A $1.99 redelivery fee is needed.", sign: "money", why: "A small fee feels harmless. It’s often a way to get your card details." },
      { text: "Pay by 6 pm or the parcel goes back.", sign: "urgency", why: "The deadline is there so you act before you check." },
      { text: "https://parcelpoint.com.rebook-now.example/pay", sign: "link", why: "Read from the right: the site is rebook-now.example. “parcelpoint.com” is decoration." },
    ],
    takeaway: "Open the courier’s own app or website and enter your tracking number there.",
  },
  {
    id: "bank",
    channel: "Text message",
    from: "Northbank",
    situation: "You have an account with Northbank.",
    lines: [
      { text: "Northbank: a new device is trying to sign in to your account.", why: "Ordinary on its own. Banks do send alerts like this, and scammers copy them." },
      { text: "If this wasn’t you, reply with the 6-digit code we just sent.", sign: "credentials", why: "The code completes the sign-in. The person asking for it is the one trying to get in." },
      { text: "Do not call the branch, as this will delay the block.", sign: "secrecy", why: "A real bank never minds you calling. This stops you from checking." },
    ],
    takeaway: "A bank doesn’t need a code back from you. Call the number on your card.",
  },
  {
    id: "library",
    channel: "Email",
    from: "Millbrook Library",
    situation: "You borrowed two books last month.",
    lines: [
      { text: "Hello, two books on your card are due back on Friday.", why: "Ordinary. It matches something you did, and the date is only information." },
      { text: "You can renew them at the desk or in the library app.", why: "Ordinary. It leaves you to get there your own way." },
      { text: "Overdue books cost 10 cents a day.", why: "Ordinary. It states a rule and doesn’t ask you to pay anything now." },
    ],
    takeaway: "Not every message with a date or a cost is a scam. Look at what it wants you to do.",
  },
  {
    id: "invoice",
    channel: "Email",
    from: "Accounts <accounts@brightline-billing.example>",
    situation: "You work in a small office that uses many suppliers.",
    lines: [
      { text: "Hello, I hope you had a good weekend.", why: "Ordinary politeness. It tells you nothing either way." },
      { text: "Our bank details have changed, so please use the new account below.", sign: "money", why: "Changed bank details are a common way to redirect a real payment." },
      { text: "Attached: Invoice_2291.pdf.exe", sign: "attachment", why: "Only the last part counts. “.exe” is a program, not a document." },
      { text: "Our phones are down today, so reply here if you have questions.", sign: "secrecy", why: "This keeps the whole conversation with the person who wrote the email." },
    ],
    takeaway: "Call the supplier on a number you already had before you change any payment details.",
  },
  {
    id: "family",
    channel: "Chat",
    from: "Unknown number",
    situation: "Your daughter lives in another city.",
    lines: [
      { text: "Hi Mum, I dropped my phone. This is my new number.", sign: "contact", why: "A new number takes away your usual way of knowing who’s writing." },
      { text: "How was your day?", why: "Ordinary small talk. Scammers use it too, but it isn’t a sign by itself." },
      { text: "I need to pay a bill and my bank app is locked. Can you send $400?", sign: "money", why: "A request for money soon after a new number is the heart of this scam." },
      { text: "It has to be before midnight.", sign: "urgency", why: "The rush leaves no time to call her." },
    ],
    takeaway: "Call the old number, or ask something only she would know.",
  },
  {
    id: "appointment",
    channel: "Text message",
    from: "Hillside Dental",
    situation: "You booked a check-up two weeks ago.",
    lines: [
      { text: "Reminder: your check-up is on Tuesday at 10:15.", why: "Ordinary. It matches a booking you made." },
      { text: "Reply YES to confirm.", why: "Ordinary. It doesn’t ask for details, money or a code." },
      { text: "To change it, call the practice.", why: "Ordinary. It leaves you to use the number you know." },
    ],
    takeaway: "You can still check for yourself by calling the practice.",
  },
];

export const signsIn = (lesson: Lesson) => lesson.lines.filter((l) => l.sign).length;

/** One point for each line judged correctly, whether that means marking it or leaving it. */
export const score = (lesson: Lesson, marked: ReadonlySet<number>) =>
  lesson.lines.filter((line, i) => marked.has(i) === Boolean(line.sign)).length;
