import { Quote } from "lucide-react";
import type { Source } from "@/lib/types";

const place = ({ page, section }: Source) =>
  [page && `Page ${page}`, section].filter(Boolean).join(", ") || "Your notes";

export function SourceLine({ source }: { source: Source }) {
  return (
    <figure className="flex gap-2.5 text-base">
      <Quote size={17} className="mt-1 shrink-0" aria-hidden />
      <div className="min-w-0">
        <figcaption className="font-semibold">{place(source)}</figcaption>
        <blockquote>{source.quote}</blockquote>
      </div>
    </figure>
  );
}
