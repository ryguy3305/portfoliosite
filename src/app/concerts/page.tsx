import type { Metadata } from "next";
import Link from "next/link";
import ConcertSpotlight from "@/components/ConcertSpotlight";
import FishToggle from "@/components/FishToggle";

export const metadata: Metadata = {
  title: "Concerts | Ryan Jackman",
  description: "A collection of the shows I’ve been to.",
};

export default function Concerts() {
  return (
    <main className="portfolio">
      <Link href="/" className="concert-home">← Ryan Jackman</Link>
      <FishToggle className="home-fish-toggle" />
      <header className="intro">
        <h1>Concerts</h1>
      </header>
      <ConcertSpotlight />
    </main>
  );
}
