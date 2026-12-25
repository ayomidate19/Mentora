import type { Metadata } from "next";
import { connection } from "next/server";
import { aiIsOn } from "@/lib/ai";

export const metadata: Metadata = { title: "How it works and privacy" };

const H = ({ children }: { children: React.ReactNode }) => <h2 className="mt-8 text-lg font-semibold">{children}</h2>;
const List = ({ children }: { children: React.ReactNode }) => <ul className="mt-2 list-disc space-y-1.5 pl-5">{children}</ul>;

export default async function PrivacyPage() {
  await connection();
  const ai = aiIsOn();
  return (
    <article className="max-w-prose">
      <h1 className="text-2xl font-semibold sm:text-3xl">How it works and privacy</h1>

      <H>How messages are checked</H>
      <p className="mt-2">
        A fixed set of rules looks for wording that scams often use, such as deadlines, requests for codes and disguised
        links. The rules run in your browser. They match patterns and don’t understand meaning.
      </p>

      <H>How links are checked</H>
      <p className="mt-2">
        ClueCloak reads the address as text and takes it apart. It never opens, previews or looks up a link, so it can’t
        tell you what’s on the page or whether anyone has reported it.
      </p>

      <H>What can go wrong</H>
      <List>
        <li>Scams with unusual wording can be missed.</li>
        <li>Honest messages can be flagged, because real companies also use deadlines and payment requests.</li>
        <li>The rules only know English and a short list of well-known company names.</li>
        <li>Text read from a screenshot can contain mistakes.</li>
      </List>
      <p className="mt-2">
        “Low concern” means we didn’t find much. It doesn’t mean a message or website is safe.
      </p>

      <H>What happens to what you paste</H>
      <List>
        <li>Messages, links and screenshots aren’t saved. They’re gone when you close or reload the page.</li>
        <li>Screenshots are read on your device and aren’t uploaded.</li>
        <li>There are no accounts, tracking cookies or analytics in ClueCloak.</li>
        <li>Your browser keeps your light or dark setting, and practice scores if you ask it to.</li>
      </List>

      <H>AI</H>
      <p className="mt-2">
        {ai
          ? "AI is available on this site. It’s only used if you choose “Explain with AI” on a result. Your message then goes to our server and on to Anthropic’s Claude, which may keep it for up to 30 days. The AI explains warning signs that the rules already found. It can’t change the rating."
          : "AI isn’t set up on this site. Every result comes from the fixed rules, and nothing you paste is sent to a server."}
      </p>

      <H>If you’ve lost money or shared details</H>
      <p className="mt-2">
        Contact your bank straight away, using the number on your card. Then report it to your country’s official fraud
        reporting service. ClueCloak doesn’t report anything for you.
      </p>
    </article>
  );
}
