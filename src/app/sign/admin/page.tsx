import type { Metadata } from "next";
import Link from "next/link";
import Guestbook from "@/components/Guestbook";
import { latestFish } from "@/lib/guestbook";

export const metadata: Metadata = { title: "Pond admin", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function SignAdmin() {
  return (
    <main className="portfolio">
      <Link href="/sign" className="concert-home">← Sign the pond</Link>
      <header className="intro"><h1>Pond admin</h1></header>
      <section><Guestbook entries={await latestFish()} admin /></section>
    </main>
  );
}
