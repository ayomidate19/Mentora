import type { Metadata } from "next";
import { Learn } from "@/components/learn";

export const metadata: Metadata = {
  title: "Practice",
  description: "Six made-up messages to practice on. Find the warning signs, then see why they matter.",
};

export default function LearnPage() {
  return <Learn />;
}
