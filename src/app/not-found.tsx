import Link from "next/link";

export default function NotFound() {
  return (
    <>
      <h1 className="text-2xl font-semibold">We can’t find that page</h1>
      <p className="mt-2 text-muted">It may have moved, or the address may be incomplete.</p>
      <p className="mt-4">
        <Link href="/" className="font-medium text-accent underline underline-offset-4">
          Check a message or link
        </Link>
      </p>
    </>
  );
}
