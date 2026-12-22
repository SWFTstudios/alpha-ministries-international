import { buildAlert, sendAlert } from "./alerts.ts";

/** Forms the site accepts, with the fields that must be filled in. */
const FORMS: Record<string, string[]> = {
  "Email Form": ["Newsletter Email 2"],
  "General Contact Form": ["Name", "Email 3"],
  "donation form": ["First Name 2", "Email"],
  "Event Registration Form": ["Event Name", "Name", "Email"],
};
const MAX_BYTES = 32_000;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const reply = (status: number, body: Record<string, unknown>) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function handleForm(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  if (request.method !== "POST") return reply(405, { error: "Method not allowed" });
  const url = new URL(request.url);
  if (request.headers.get("Origin") !== url.origin) return reply(403, { error: "Forbidden" });
  if (Number(request.headers.get("Content-Length") ?? MAX_BYTES + 1) > MAX_BYTES) return reply(413, { error: "Too large" });

  const client = request.headers.get("CF-Connecting-IP") ?? "unknown";
  if (!(await env.FORM_LIMIT.limit({ key: client })).success) return reply(429, { error: "Too many submissions" });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return reply(400, { error: "Invalid request" });
  }
  const { form, page, fields, website } = (body ?? {}) as Record<string, unknown>;
  // "website" is invisible to people, so only bots fill it in.
  if (website) return reply(200, { ok: true });
  if (typeof form !== "string" || !Object.hasOwn(FORMS, form) || typeof fields !== "object" || fields === null) {
    return reply(400, { error: "Unknown form" });
  }

  const clean: Record<string, string> = {};
  for (const [name, value] of Object.entries(fields).slice(0, 30)) {
    if (typeof value === "string") clean[name.slice(0, 100)] = value.trim().slice(0, 5000);
  }
  const missing = FORMS[form]!.filter((name) => !clean[name]);
  if (missing.length > 0) return reply(400, { error: `Missing: ${missing.join(", ")}` });
  const badEmail = Object.entries(clean).some(([name, value]) => name.includes("Email") && value && !EMAIL.test(value));
  if (badEmail) return reply(400, { error: "Invalid email address" });

  const id = crypto.randomUUID();
  const from = typeof page === "string" ? page.slice(0, 300) : "";
  await env.DB.prepare("INSERT INTO form_submissions (id, form, page, data) VALUES (?, ?, ?, ?)")
    .bind(id, form, from, JSON.stringify(clean))
    .run();
  ctx.waitUntil(sendAlert(env, id, buildAlert(form, from, clean)));
  return reply(200, { ok: true });
}
