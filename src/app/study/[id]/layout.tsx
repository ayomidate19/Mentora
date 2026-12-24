import { StudyProvider } from "@/components/study";

export default function StudyLayout({ children }: { children: React.ReactNode }) {
  return <StudyProvider>{children}</StudyProvider>;
}
