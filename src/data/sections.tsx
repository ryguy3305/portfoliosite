import type { ExperienceScene } from "@/lib/dotStage";
import type { ReactNode } from "react";
import Link from "next/link";
import { cities, shows } from "@/components/ConcertMap";

export type Entry = { id: string; name: string; date: string; role: string; award?: string; story: ReactNode; links?: ReactNode };

export const experience: (Entry & { scene: ExperienceScene; picture: string; credit: { by: string; href: string } })[] = [
  {
    scene: "stagecoach", picture: "A dotted stagecoach pulled by two horses through the dust",
    credit: { by: "Yellowstone National Park", href: "https://commons.wikimedia.org/wiki/File:Stagecoach_ride_from_Roosevelt_(15192256605).jpg" },
    id: "wells-fargo", name: "Wells Fargo", role: "Software Engineering Intern", date: "June–Aug. 2026",
    story: "I shipped changes to Azure-hosted CRM workflows used by 1,500+ people and retired a deprecated integration. I also traced a legacy integration across 21 upstream applications and documented fixes for production release and audit. Adopting GitHub Copilot and AI agents cut implementation time by about 50%, with tests and code review.",
  },
  {
    scene: "servers", picture: "A dotted data center aisle lit blue by its servers",
    credit: { by: "the U.S. Department of Energy", href: "https://commons.wikimedia.org/wiki/File:Cable_racks_at_grid_computing_center,_Fermilab_with_blue_lights.jpg" },
    id: "vertiv", name: "Vertiv", role: "Computer Engineering Intern, Columbus", date: "May–Aug. 2025",
    story: "I built and owned a full-stack developer platform adopted by 15+ engineers. It cut environment setup time by 40–60% and turned a six-step deployment into one click.",
  },
  {
    scene: "orton", picture: "Ohio State’s Orton Hall on a foggy night, drawn in dots",
    credit: { by: "Kevin Payravi, CC BY-SA 4.0", href: "https://commons.wikimedia.org/wiki/File:Orton_Hall_in_fog,_The_Ohio_State_University_(alt._exposure).jpg" },
    id: "ohio-state", name: "Ohio State", role: "Teaching Assistant, Software Startups", date: "Aug. 2026–present",
    story: "At The Ohio State University, I mentor 20–30 students across 8 startup teams, from customer discovery and product-market fit to an MVP. I built and deployed the web app that runs the course’s Pitch Day, where 4 judges score 8 teams’ pitches live. I also coordinated 14+ guest speakers, including the founder of a $1B+ startup.",
  },
  {
    scene: "columbus", picture: "The Columbus skyline over the river at dusk, drawn in dots",
    credit: { by: "Carol M. Highsmith", href: "https://commons.wikimedia.org/wiki/File:Columbus,_Ohio_-_Highsmith_39.jpg" },
    id: "ohio", name: "OHI/O", role: "President, OSU’s Hackathon Program", date: "Aug. 2024–present",
    story: "I lead a 20+ member executive board running a year-round hackathon program for 800+ participants. I led HackOHI/O 2026 (1,085 registrants from 57 schools, 16 sponsors, and a $100K+ budget) and MakeOHI/O 2026 (475 registrants, 54 projects, and 22 mentors). I also created OHI/O’s first game jam.",
    links: <><Link href="/ohio">the whole story</Link><a href="https://hack.osu.edu/make/2026">MakeOHI/O 2026</a></>,
  },
  {
    scene: "campfire", picture: "A dotted campfire throwing sparks",
    credit: { by: "Tony Webster, CC BY 2.0", href: "https://commons.wikimedia.org/wiki/File:Campfire_(2642914480).jpg" },
    id: "peer-mentors", name: "CSE Peer Mentors", role: "Vice President, Ohio State College of Engineering", date: "Previous",
    story: "I helped lead the peer mentoring program for computer science and engineering students.",
  },
];

export const projects: Entry[] = [
  {
    id: "turnbook", name: "Turnbook", role: "Spaced repetition for Rubik’s Cube algorithms", date: "December 2026",
    story: "Build a deck from the one-look OLL cases you know, save your preferred algorithms, and practice on a physical cube. Rate each solve to schedule your next review.",
    links: <a href="/projects/turnbook/index.html">open the OLL trainer</a>,
  },
  {
    id: "boxart", name: "BoxArt", role: "Game review app", date: "November 2026–present",
    story: "A Letterboxd-style app for reviewing games, with a 27-endpoint REST API. Caching 1,100+ games in Postgres cut lookups from 200–500 ms to under 10 ms, and transactions with row locking keep concurrent list edits consistent. I wrote 161 tests against a real Postgres database, and GitHub Actions runs them on every pull request. I’m migrating the API to AWS Lambda and API Gateway, using AWS SAM and OIDC-based deployments.",
  },
  {
    id: "player-signals", name: "Player Signals", role: "Riot Games hackathon", award: "2nd place", date: "November 2026",
    story: "I built the simulator for our team’s LLM pipeline, which turns player feedback into tested balance patches. It runs up to 10,000 seeded battles per patch to measure changes in win rates and is covered by 41 tests.",
  },
  {
    id: "brandline", name: "BrandLine", role: "Brand guideline auditing tool", date: "March 2026",
    story: "An app that uses Gemini to turn guideline PDFs into rules, then scores designs using weighted checks for color, typography, and copy. I wrote 60 unit tests for the checks.",
  },
  {
    id: "quantathon", name: "SIAM2I Quantathon", role: "Nationwide Insurance Quantathon", award: "1st place", date: "March 2025",
    story: "Our team took first place.",
    links: <a href="https://www.youtube.com/watch?v=4dQUfS9YN8w">watch our presentation</a>,
  },
  {
    id: "eyedentify", name: "EyeDentify", role: "Boilermake XII, Roboflow track", award: "1st place", date: "February 2025",
    story: "A computer-vision app that detects signs of eye strain from a live webcam, with blink detection and break reminders.",
    links: <a href="https://devpost.com/software/eyedentify-3leky5">view it on Devpost</a>,
  },
];

const words = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];

export const interests: { id: "concerts" | "cubes" | "games" | "cards" | "albums"; name: string; picture: string; text: string; links?: ReactNode; goto?: { route: string; label: string } }[] = [
  {
    id: "concerts", name: "concerts", picture: "A dotted map of the United States with the cities where I’ve been to concerts",
    text: `In my free time, I like going to concerts. Since ${shows[0].date.slice(0, 4)} they’ve taken me to ${words[cities.length] ?? cities.length} cities, from Columbus to New York.`,
  },
  {
    id: "cubes", name: "Rubik’s cubes", picture: "A dotted Rubik’s cube",
    text: "I built Turnbook to practice one-look OLL on a physical cube. Rate each solve, and it schedules your next review.",
    links: <a href="/projects/turnbook/index.html">try Turnbook</a>,
  },
  {
    id: "games", name: "games", picture: "Kirby and Mew drawn in dots",
    text: "League, Valorant, Pokémon, and Kirby. I’m also building BoxArt, a place to review the games you play.",
    goto: { route: "projects/boxart", label: "about BoxArt" },
  },
  {
    id: "cards", name: "trading cards", picture: "My Pokémon cards drawn in dots",
    text: "I’m into trading cards, too, mostly Pokémon. Here are my ten most valuable from childhood, and from recently, at PriceCharting’s December 2026 prices.",
  },
  {
    id: "albums", name: "music", picture: "Four album covers drawn in dots",
    text: "Four favorites: SMILE! :D by Porter Robinson, Y’all by glaive, SISTER by Frost Children, and HALO by Tiffany Day.",
  },
];
