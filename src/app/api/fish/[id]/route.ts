import { timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";

// Admin delete, authorized by the ADMIN_PASSWORD env var sent as x-admin-password.
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const expected = Buffer.from(process.env.ADMIN_PASSWORD ?? "");
  const given = Buffer.from(req.headers.get("x-admin-password") ?? "");
  if (!expected.length || given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return Response.json({ error: "Wrong password." }, { status: 401 });
  }
  const id = Number((await params).id);
  if (!Number.isInteger(id)) return Response.json({ error: "Bad id." }, { status: 400 });
  await db()`DELETE FROM fish WHERE id = ${id}`;
  return new Response(null, { status: 204 });
}
