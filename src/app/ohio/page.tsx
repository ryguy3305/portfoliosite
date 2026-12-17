import type { Metadata } from "next";
import Link from "next/link";
import FishToggle from "@/components/FishToggle";

export const metadata: Metadata = {
  title: "OHI/O | Ryan Jackman",
  description: "What I’ve done as president of OHI/O, Ohio State’s hackathon organization.",
};

const people = {
  christian: "https://www.linkedin.com/in/christian-hower-42b177319/",
  tony: "https://www.linkedin.com/in/tonychen05/",
  angelina: "https://www.linkedin.com/in/aphin/",
  pratham: "https://www.linkedin.com/in/pratham-ujalambkar-280553241/",
  will: "https://www.linkedin.com/in/will-frautschy",
};

const gameReport = "https://www.canva.com/design/DAHDBhmchA4/6pH7HdPvEO9wZwwW26XCTQ/watch?utm_content=DAHDBhmchA4&utm_campaign=designshare&utm_medium=link2&utm_source=uniquelinks&utlId=h4481fff4e0";

const work = [
  {
    name: "Game I/O",
    role: "Co-founder",
    hue: 280,
    description: (
      <>
        <p>In my first semester with OHI/O, I joined the sponsorship and marketing committees and quickly fell in love with the mission: empowering the tech community at Ohio State and beyond.</p>
        <p>There I met <a href={people.christian}>Christian Hower</a>. We kept coming back to the same thought: for an organization built around hackathons and buildathons, it was a little silly that we didn’t have a game jam, a hackathon for making video games. When we brought it to leadership, the answer was simple: “Well, make it happen then.”</p>
        <p>That moment shaped my time at Ohio State. I was trusted to create something that would reach real people, and I got to build it from the ground up.</p>
      </>
    ),
    stats: ["OHI/O’s first game jam"],
    link: { href: gameReport, label: "Game I/O event report" },
  },
  {
    name: "MakeOHI/O",
    role: "Co-lead · 2026",
    hue: 30,
    description: (
      <>
        <p>That same semester, a sudden change in leadership left MakeOHI/O without a lead. I handed Game I/O to <a href={people.tony}>Tony</a> and <a href={people.angelina}>Angelina</a>, who absolutely killed it (<a href={gameReport}>see their report</a>), and stepped in to lead MakeOHI/O with <a href={people.pratham}>Pratham</a>.</p>
        <p>We broke our registration and submission records and brought up a strong new group of leaders along the way.</p>
      </>
    ),
    stats: ["475 registrants", "54 projects", "22 mentors"],
    link: { href: "https://hack.osu.edu/make/2026", label: "MakeOHI/O 2026" },
  },
  {
    name: "HackOHI/O",
    role: "Co-lead · 2026",
    hue: 0,
    description: (
      <>
        <p>After MakeOHI/O, I knew I wanted to lead the organization and its largest event. I teamed up with <a href={people.will}>Will</a>, our longtime tech lead, and we ran HackOHI/O together.</p>
        <p>It gave us a front-row seat to how AI is changing tech for undergraduates. Technical skill was no longer the moat. Good ideas and strong presentations were.</p>
      </>
    ),
    stats: ["1,085 registrants", "57 schools", "16 sponsors", "$100K+ budget"],
  },
];

export default function Ohio() {
  return (
    <main className="portfolio">
      <Link href="/" className="concert-home">← Ryan Jackman</Link>
      <FishToggle className="home-fish-toggle" />
      <aside className="construction" role="note">
        <p className="construction-title">Under construction</p>
        <p>This page isn’t finished yet :) Here’s a preview.</p>
      </aside>
      <header className="intro">
        <h1>OHI/O</h1>
        <p>I’ve been president of <a href="https://hack.osu.edu/">OHI/O</a>, Ohio State’s hackathon organization, since August 2024. I lead a 20+ member executive board that runs a year-round program for 800+ participants. Here’s what I’ve built and led.</p>
      </header>
      <ol className="ohio-list">
        {work.map((item, i) => (
          <li key={item.name} className="ohio-item">
            <div className="ohio-photo" style={{ "--hue": item.hue } as React.CSSProperties} role="img" aria-label={`Photo placeholder for ${item.name}`}>
              <span>{item.name}</span>
            </div>
            <p className="ohio-eyebrow"><span>{String(i + 1).padStart(2, "0")}</span>{item.role}</p>
            <h2>{item.name}</h2>
            <div className="ohio-description">{item.description}</div>
            <ul className="ohio-stats">
              {item.stats.map((stat) => <li key={stat}>{stat}</li>)}
            </ul>
            {item.link && <p className="ohio-link"><a href={item.link.href}>{item.link.label} →</a></p>}
          </li>
        ))}
      </ol>
      <section className="ohio-next" aria-labelledby="ohio-next-title">
        <p className="ohio-eyebrow">Coming soon</p>
        <h2 id="ohio-next-title">What’s next</h2>
        <p className="ohio-description"><a href={people.christian}>Christian</a> and I are back in the kitchen, cooking up something brand new for OHI/O. AI is changing the industry fast, and we want Ohio State students to be more than prepared for it. We want them to be top talent.</p>
      </section>
    </main>
  );
}
