import type { Metadata } from "next";
import Link from "next/link";
import FishMaker from "@/components/FishMaker";
import FishToggle from "@/components/FishToggle";
import Guestbook from "@/components/Guestbook";
import { latestFish } from "@/lib/guestbook";

export const metadata: Metadata = {
  title: "Sign the pond | Ryan Jackman",
  description: "Make a koi, sign your name, and add it to the pond on my site.",
};
export const dynamic = "force-dynamic";

export default async function Sign() {
  const entries = await latestFish();
  return (
    <main className="portfolio">
      <p className="page-name"><Link href="/#bio">Ryan Jackman</Link></p>
      <header className="intro">
        <h1>Sign the pond</h1>
        <p>Every koi swimming behind this site was made by someone who stopped by. Make yours, sign it, and it joins the pond.</p>
        <p className="page-links"><Link href="/#people">back</Link><FishToggle /></p>
      </header>
      <FishMaker />
      <section aria-labelledby="guestbook-title">
        <h2 id="guestbook-title">Signed by</h2>
        <Guestbook entries={entries} />
      </section>
    </main>
  );
}
