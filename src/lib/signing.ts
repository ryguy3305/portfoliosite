import { englishDataset, englishRecommendedTransformers, RegExpMatcher } from "obscenity";
import { MESSAGE_MAX, NAME_MAX, PAINT_COLS, PAINT_ROWS, PALETTE, VARIETIES, type FishDesign } from "@/lib/koi";

const profanity = new RegExpMatcher({ ...englishDataset.build(), ...englishRecommendedTransformers });
const PAINT_RE = new RegExp(`^[0-${PALETTE.length - 1}]{${PAINT_ROWS * PAINT_COLS}}$`);
const LINK_RE = /https?:|www\.|\.(com|net|org|io|xyz|ru)\b/i;
// Drop control/invisible characters and collapse whitespace.
const clean = (v: unknown) => (typeof v === "string" ? v.replace(/[\p{C}]/gu, "").replace(/\s+/g, " ").trim() : "");

export type Signature = FishDesign & { name: string; message: string | null };

// Returns the cleaned signature, or an error message to show the visitor.
export function checkSignature(body: Record<string, unknown>): Signature | string {
  const name = clean(body.name);
  const message = clean(body.message);
  // Blank, or just "fish" (people kept naming the fish instead of signing).
  if (!name || name.replace(/[^a-z]/gi, "").toLowerCase() === "fish") return "This is for your name, not your fish’s!";
  if (name.length > NAME_MAX) return `Keep your name to ${NAME_MAX} characters.`;
  if (message.length > MESSAGE_MAX) return `Keep your message to ${MESSAGE_MAX} characters.`;
  if (LINK_RE.test(name) || LINK_RE.test(message)) return "Links aren’t allowed.";
  if (profanity.hasMatch(name) || profanity.hasMatch(message)) return "Please keep it friendly.";

  const { variety, seed, colors, paint } = body;
  const v = Number.isInteger(variety) ? VARIETIES[variety as number] : undefined;
  let design: FishDesign;
  if (typeof paint === "string" && PAINT_RE.test(paint)) design = { variety: null, seed: null, colors: null, paint };
  else if (v && typeof seed === "number" && seed >= 0 && seed < 100 && typeof colors === "string" && new RegExp(`^[0-${PALETTE.length - 1}]{${v.colors.length}}$`).test(colors))
    design = { variety: variety as number, seed, colors, paint: null };
  else return "That fish didn’t come through. Try again.";
  return { ...design, name, message: message || null };
}
