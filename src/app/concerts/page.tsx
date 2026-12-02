import type { Metadata } from "next";
import Link from "next/link";
import ConcertTimeline from "@/components/ConcertTimeline";

export const metadata: Metadata = {
  title: "Concerts | Ryan Jackman",
  description: "A collection of the shows I’ve been to.",
};

export default function Concerts() {
  return (
    <main className="concert-page">
      <Link href="/" className="concert-back">Ryan Jackman</Link>
      <header className="concert-intro">
        <h1>Concerts</h1>
      </header>
      <ConcertTimeline />
    </main>
  );
}
