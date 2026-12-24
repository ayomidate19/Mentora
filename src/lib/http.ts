import { cookies, headers } from "next/headers";
import { AppError } from "./errors";
import { isUuid } from "./store";

const COOKIE = "mentora_learner";

/** An anonymous id in an httpOnly cookie. It ties saved work to this browser without a sign-up. */
export async function learnerId(): Promise<string> {
  const jar = await cookies();
  const existing = jar.get(COOKIE)?.value;
  if (existing && isUuid(existing)) return existing;
  const id = crypto.randomUUID();
  jar.set(COOKIE, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: (await headers()).get("x-forwarded-proto") === "https",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  return id;
}

export async function handle(work: () => Promise<unknown>): Promise<Response> {
  try {
    return Response.json(await work());
  } catch (error) {
    if (error instanceof AppError) {
      return Response.json({ error: error.message, code: error.code }, { status: error.status });
    }
    console.error(error);
    return Response.json(
      { error: "Something went wrong on our side. Try again.", code: "internal" },
      { status: 500 },
    );
  }
}
