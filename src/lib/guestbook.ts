import { db } from "@/lib/db";
import type { SignedFish } from "@/lib/koi";

// Newest signatures for the guestbook; empty if the database isn't reachable.
export async function latestFish(): Promise<SignedFish[]> {
  try {
    return (await db()`SELECT id, name, message, variety, seed, colors, paint, created_at FROM fish ORDER BY created_at DESC LIMIT 300`) as SignedFish[];
  } catch {
    return [];
  }
}
