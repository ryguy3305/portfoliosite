import { createHash } from "node:crypto";
import { checkBotId } from "botid/server";
import { db } from "@/lib/db";
import type { SignedFish } from "@/lib/koi";
import { checkSignature } from "@/lib/signing";

export const dynamic = "force-dynamic";
const PER_HOUR = 3;

// A random handful of signed fish for the pond.
export async function GET() {
  try {
    const rows = await db()`SELECT id, name, message, variety, seed, colors, paint, created_at FROM fish ORDER BY random() LIMIT 16`;
    return Response.json(rows, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json([], { status: 503 });
  }
}

export async function POST(req: Request) {
  if ((await checkBotId()).isBot) return Response.json({ error: "Only real people can sign the pond." }, { status: 403 });
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return Response.json({ error: "Bad request." }, { status: 400 });
  // Honeypot: people never see this field, bots fill it in. Pretend it worked.
  if (body.website) return Response.json({ ok: true });

  const sig = checkSignature(body);
  if (typeof sig === "string") return Response.json({ error: sig }, { status: 400 });

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  const ipHash = createHash("sha256").update(ip).digest("hex");
  const sql = db();
  const [{ count }] = await sql`SELECT count(*)::int AS count FROM fish WHERE ip_hash = ${ipHash} AND created_at > now() - interval '1 hour'`;
  if (count >= PER_HOUR) return Response.json({ error: "That’s plenty of fish for now. Try again in an hour." }, { status: 429 });

  const [fish] = await sql`
    INSERT INTO fish (name, message, variety, seed, colors, paint, ip_hash, ip)
    VALUES (${sig.name}, ${sig.message}, ${sig.variety}, ${sig.seed}, ${sig.colors}, ${sig.paint}, ${ipHash}, ${ip})
    RETURNING id, name, message, variety, seed, colors, paint, created_at`;
  return Response.json(fish as SignedFish, { status: 201 });
}
