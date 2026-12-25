import { connection } from "next/server";
import { Checker } from "@/components/checker";
import { aiIsOn } from "@/lib/ai";

export default async function Home() {
  // Read the AI setting when the page is requested, not when the app is built.
  await connection();
  return <Checker aiOn={aiIsOn()} />;
}
