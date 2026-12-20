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
      <p className="page-name"><Link href="/#bio">Ryan Jackman</Link></p>
      <header className="intro">
        <h1>Concerts</h1>
        <p className="page-links"><Link href="/#interests/concerts">back</Link><FishToggle /></p>
      </header>
      <ConcertSpotlight />
    </main>
  );
}
