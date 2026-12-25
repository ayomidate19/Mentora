import type { Level, LinkInfo, Problem } from "./types";

// Reads web addresses as text. Nothing in ClueCloak ever opens, looks up or requests them.

const TLDS =
  "com|net|org|info|biz|co|io|me|app|dev|gov|edu|uk|us|ca|au|de|fr|es|it|nl|in|ng|za|ke|ie|nz|eu|ru|cn|xyz|top|click|link|icu|shop|site|online|live|support|vip|cam|buzz|rest|cc|tk|ml|ga|cf|gq|ly|gd|to|gl";
const HOST = "(?:[\\p{L}\\p{N}](?:[\\p{L}\\p{N}-]*[\\p{L}\\p{N}])?\\.)+";
const LINK = new RegExp(
  `\\b(?:https?|hxxps?)://[^\\s<>"“”]+|(?<![\\p{L}\\p{N}@.-])(?:www\\.\\S+|${HOST}(?:${TLDS})(?![\\p{L}\\p{N}-])(?!\\.[\\p{L}\\p{N}])(?::\\d+)?(?:[/?#][^\\s<>"“”]*)?)`,
  "giu",
);

const SHORTENERS = new Set(
  "bit.ly tinyurl.com t.co goo.gl is.gd ow.ly cutt.ly rb.gy t.ly shorturl.at rebrand.ly buff.ly tiny.cc s.id".split(" "),
);
const CHEAP = new Set("xyz top click link icu shop site online live support vip cam buzz rest zip mov cc tk ml ga cf gq".split(" "));
const BRANDS =
  "paypal amazon apple icloud microsoft office365 google gmail netflix facebook instagram whatsapp fedex ups usps dhl royalmail evri chase wellsfargo bankofamerica citibank barclays hsbc santander coinbase binance steam spotify linkedin docusign dropbox irs hmrc".split(
    " ",
  );
// Ordinary words that happen to be one letter away from a name above.
const REAL_WORDS = new Set(["finance", "cloud", "clouds", "goggle", "barclay"]);
// Real addresses that contain a brand name without being the brand's main site.
const ALSO_REAL = new Set(
  "microsoftonline.com microsoft365.com amazonaws.com googleapis.com googleusercontent.com googlemail.com facebookmail.com paypalobjects.com applemusic.com".split(" "),
);
// Services where anyone can open a page under a shared address, so the label in front is what identifies it.
const SHARED = new Set(
  "vercel.app netlify.app github.io gitlab.io pages.dev workers.dev web.app firebaseapp.com herokuapp.com blogspot.com weebly.com wixsite.com wordpress.com".split(" "),
);
const SECOND_LEVEL = new Set(["co", "com", "org", "gov", "ac", "net", "edu"]);

const unswap = (s: string) =>
  s.replace(/0/g, "o").replace(/1/g, "l").replace(/3/g, "e").replace(/5/g, "s").replace(/rn/g, "m").replace(/vv/g, "w");

/** The last two labels, or three for endings such as co.uk. An approximation that needs no lookup. */
function siteOf(host: string) {
  const labels = host.split(".");
  const country = labels.length > 2 && labels.at(-1)!.length === 2 && SECOND_LEVEL.has(labels.at(-2)!);
  const shared = labels.length > 2 && SHARED.has(labels.slice(-2).join("."));
  return labels.slice(country || shared ? -3 : -2).join(".");
}

function copiedBrand(host: string, site: string): string | null {
  const [owner, ...ending] = site.split(".");
  if (ALSO_REAL.has(site)) return null;
  const officialEnding =
    !CHEAP.has(ending.at(-1)!) && /^(com|net|org|gov|co|gov\.\w\w|co\.\w\w|com\.\w\w|\w\w)$/.test(ending.join("."));
  for (const brand of BRANDS) {
    if (owner === brand && officialEnding) return null;
  }
  const parts = host.split(/[.-]/);
  for (const brand of BRANDS) {
    const hit = parts.some((p) => {
      // Real words such as "groups" contain short names, so those must match a whole part.
      const same = (value: string) => value === brand || (brand.length >= 6 && value.includes(brand));
      return same(p) || same(unswap(p));
    });
    if (hit) return brand;
  }
  return null;
}

/** True when one letter was added, dropped, changed or swapped with its neighbor. */
export function oneTypo(a: string, b: string): boolean {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const restA = a.slice(i);
  const restB = b.slice(i);
  return (
    restA.slice(1) === restB.slice(1) ||
    restA.slice(1) === restB ||
    restA === restB.slice(1) ||
    (restA.length > 1 && restA[0] === restB[1] && restA[1] === restB[0] && restA.slice(2) === restB.slice(2))
  );
}

/** Short names are skipped, because too many ordinary words are one letter away from them. */
function misspelledBrand(host: string): { part: string; brand: string } | null {
  for (const part of host.split(/[.-]/)) {
    if (REAL_WORDS.has(part)) continue;
    const brand = BRANDS.find((b) => b.length >= 6 && oneTypo(part, b));
    if (brand) return { part, brand };
  }
  return null;
}

function inspect(raw: string): { url: URL; host: string; site: string; hasScheme: boolean; problems: Problem[] } | null {
  const typed = raw.replace(/^hxxp/i, "http");
  const hasScheme = /^https?:/i.test(typed);
  let url: URL;
  try {
    // Parsing only splits the text into parts. It makes no request.
    url = new URL(hasScheme ? typed : `https://${typed}`);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  const problems: Problem[] = [];
  const isIp = /^\d+(\.\d+){3}$/.test(host) || host.startsWith("[");
  const site = isIp ? host : siteOf(host);
  const add = (weight: 1 | 2 | 3, text: string) => problems.push({ weight, text });

  if (url.username || url.password) {
    add(3, `Everything before the @ is a decoy. This link really goes to ${site}.`);
  }
  if (isIp) add(3, "It uses a bare number instead of a name. Real companies don’t send links like that.");
  if (/(^|\.)xn--/.test(host)) {
    add(3, "It contains letters from another alphabet that can look the same as ordinary ones, so the name may be a copy.");
  }
  const brand = isIp ? null : copiedBrand(host, site);
  if (brand) add(3, `It includes a name that looks like “${brand}”, but the site is ${site}, which isn’t an address we’d expect for them.`);
  const typo = isIp || brand ? null : misspelledBrand(host);
  if (typo) add(3, `“${typo.part}” is one letter away from “${typo.brand}”. Misspelled names are easy to miss at a glance.`);
  const front = isIp ? "" : host.slice(0, -site.length - 1);
  if (!brand && /(?:^|\.)[a-z0-9-]{2,}\.(?:com|net|org|gov|co\.uk)$/.test(front)) {
    add(3, `It starts with “${front}” to look like that site, but the part that counts is at the end: ${site}.`);
  } else if (front.split(".").length > 3) {
    add(1, "It has a long chain of names in front of the real site, which can push the real one out of view.");
  }
  if (url.port) add(1, "It has an extra number after the site name, which ordinary public sites rarely use.");
  if (/https?(?::|%3a)(?:\/|%2f){2}/i.test(url.pathname + url.search)) {
    add(1, "It has a second address inside it, so it may pass you on to a different site.");
  }
  if (SHARED.has(site.split(".").slice(1).join("."))) {
    add(1, "It’s on a free hosting service, where anyone can open a page under a name they choose.");
  }
  if (SHORTENERS.has(site)) add(2, "It’s a shortened link, so you can’t see where it goes.");
  if (CHEAP.has(site.split(".").at(-1)!)) add(1, `Addresses ending in .${site.split(".").at(-1)} are cheap to register and turn up often in scams.`);
  if (host.split("-").length > 3) add(1, "The name strings several words together with hyphens, which is common in throwaway sites.");
  if (hasScheme && url.protocol === "http:") add(1, "It starts with http, not https, so the connection isn’t protected.");
  return { url, host, site, hasScheme, problems };
}

export function findLinks(text: string): LinkInfo[] {
  return [...text.matchAll(LINK)].flatMap((match) => {
    const raw = match[0].replace(/[.,;:!?)\]}'"’”]+$/u, "");
    // Accept addresses that were already made safe to share, such as example[.]com.
    const info = inspect(raw.replace(/\[\.\]/g, "."));
    return info ? [{ start: match.index, end: match.index + raw.length, site: info.site, problems: info.problems }] : [];
  });
}

/** Makes addresses unclickable wherever they're shown or copied. */
export const defang = (text: string) => defangParts(text).join("");

/** The same, one entry per character of the original, so offsets into the message still work. */
export function defangParts(text: string): string[] {
  const out = text.split("");
  for (const { start, end } of findLinks(text)) {
    if (/^http/i.test(text.slice(start, end))) out[start + 1] = out[start + 2] = "x";
    for (let i = start; i < end; i++) if (text[i] === "." && text[i - 1] !== "[") out[i] = "[.]";
  }
  return out;
}

export interface AddressPart {
  name: string;
  value: string;
  note: string;
}

export interface AddressReport {
  address: string;
  site: string;
  level: Level;
  problems: Problem[];
  parts: AddressPart[];
}

export const MAX_ADDRESS = 2_000;

/** Takes one address apart. This reads the text only: it makes no request and looks nothing up. */
export function inspectAddress(input: string): AddressReport | { error: string } {
  const address = input.trim().replace(/^[<("'“]+|[>)"'”]+$/gu, "").replace(/\[\.\]/g, ".");
  if (!address) return { error: "Paste a web address first." };
  if (address.length > MAX_ADDRESS) return { error: "That address is too long to check." };
  if (/\s/u.test(address)) return { error: "Paste one address on its own. To check a whole message, use the Message tab." };
  if (/^[^@/:]+@[^@/:]+$/u.test(address)) return { error: "That looks like an email address. This tool checks web addresses." };
  if (/^[a-z][a-z\d+.-]*:/iu.test(address) && !/^h(?:tt|xx)ps?:\/\//iu.test(address) && !/^[^/:]+\.[^/:]+:\d+(?:[/?#]|$)/u.test(address)) {
    return { error: "That isn’t an ordinary web address. Don’t paste it into a browser. Addresses for websites start with http:// or https://." };
  }
  const info = inspect(address);
  if (!info || (!info.host.includes(".") && !info.host.startsWith("["))) {
    return { error: "That doesn’t look like a web address. Check that you copied all of it, for example example.com/page." };
  }
  const { url, host, site, hasScheme, problems } = info;
  const shown = (s: string) => s.replaceAll(".", "[.]");
  const front = host === site ? "" : host.slice(0, -site.length - 1);
  const part = (name: string, value: string, note: string) => (value ? [{ name, value, note }] : []);
  const strongest = Math.max(0, ...problems.map((p) => p.weight));
  const total = problems.reduce((sum, p) => sum + p.weight, 0);
  return {
    address: defang(address),
    site: shown(site),
    level: strongest === 3 ? "high" : total >= 2 ? "some" : "low",
    problems,
    parts: [
      ...part(
        "Connection",
        hasScheme ? url.protocol.slice(0, -1) : "",
        url.protocol === "https:" ? "Encrypted. That says nothing about who runs the site." : "Not encrypted, so others on the network could read or change the page.",
      ),
      ...part("Before the @", shown([url.username, url.password].filter(Boolean).join(":")), "Not part of the site’s name. It can say anything."),
      ...part("In front of the site", shown(front), "Chosen freely by whoever runs the site."),
      ...part("Site", shown(site), "Whoever controls this name controls the page."),
      ...part("Port", url.port, "A technical number that public sites rarely show."),
      ...part("Page", url.pathname === "/" ? "" : shown(url.pathname), "Chosen freely by whoever runs the site."),
      ...part("Extra data", shown(url.search.slice(1)), "Passed to the site when the address is opened. It can identify who clicked."),
    ],
  };
}
