import Link from "next/link";
import ExpandableEntry from "@/components/ExpandableEntry";
import FishToggle from "@/components/FishToggle";
import StartPage from "@/components/StartPage";

export default function Home() {
  return (
    <main className="portfolio">
      <StartPage />
      <FishToggle className="home-fish-toggle" />
      <header className="intro">
        <h1>Ryan Jackman</h1>
        <p>I’m studying computer science & engineering at Ohio State and expect to graduate in May 2027. I’ve interned in software engineering at Wells Fargo and computer engineering at Vertiv. At Vertiv, I built a platform that let 15+ engineers deploy in one click instead of six steps.</p>
        <p>I’m also president of <Link href="/ohio">OHI/O</Link> (OSU’s Hackathon Program) and a TA for Software Startups.</p>
        <p>In my free time, I like going to <Link href="/concerts">concerts</Link>.</p>
        <p>The koi in the background were made by visitors. <Link href="/sign">Sign my site and add a fish to the pond</Link>.</p>
        <nav aria-label="Contact and profiles">
          <a href="mailto:jackman.55@osu.edu">Email</a>
          <a href="https://github.com/ryguy3305">GitHub</a>
          <a href="https://www.linkedin.com/in/rcjackman/">LinkedIn</a>
          <a href="/ryanjackmanresume.pdf">Résumé</a>
        </nav>
      </header>

      <section aria-labelledby="experience-title">
        <h2 id="experience-title">Experience</h2>
        <ExpandableEntry logo="/logos/wells-fargo.svg" title="Wells Fargo" subtitle="Software Engineering Intern" date="June–Aug. 2026">
          <ul><li>Shipped changes to Azure-hosted CRM workflows used by 1,500+ people and retired a deprecated integration.</li><li>Traced a legacy integration across 21 upstream applications and documented fixes for production release and audit.</li><li>Adopted GitHub Copilot and AI agents, cutting implementation time by about 50% with tests and code review.</li></ul>
        </ExpandableEntry>
        <ExpandableEntry logo="/logos/vertiv.svg" title="Vertiv" subtitle="Computer Engineering Intern · Columbus" date="May–Aug. 2025">
          <ul><li>Built and owned a full-stack developer platform adopted by 15+ engineers.</li><li>Cut environment setup time by 40–60% and replaced a six-step deployment process with a one-click workflow.</li></ul>
        </ExpandableEntry>
        <ExpandableEntry logo="/logos/ohio-state.svg" title="The Ohio State University" subtitle="Teaching Assistant · Software Startups" date="Aug. 2026–present">
          <ul>
            <li>Built and deployed a web app to run the course’s Pitch Day, letting 4 judges score 8 teams’ pitches live.</li>
            <li>Mentor 20–30 students across 8 startup teams from customer discovery and product-market fit to an MVP.</li>
            <li>Coordinated 14+ guest speakers for the course, including the founder of a $1B+ startup.</li>
          </ul>
        </ExpandableEntry>
      </section>

      <section aria-labelledby="leadership-title">
        <h2 id="leadership-title">Leadership</h2>
        <ExpandableEntry logo="/logos/hack-ohio.svg" title="OHI/O (OSU’s Hackathon Program)" subtitle="President" date="Aug. 2024–present">
          <ul><li>Lead a 20+ member executive board running a year-round hackathon program for 800+ participants.</li><li>Led HackOHI/O 2026: 1,085 registrants from 57 schools, 16 sponsors, and a $100K+ budget.</li><li>Led <a href="https://hack.osu.edu/make/2026">MakeOHI/O 2026</a>: 475 registrants, 54 projects, and 22 mentors.</li><li>Created OHI/O’s first game jam.</li></ul>
        </ExpandableEntry>
        <ExpandableEntry logo="/logos/ohio-state.svg" title="CSE Peer Mentors" subtitle="Vice President · Ohio State College of Engineering" date="Previous">
          <p>Helped lead the peer mentoring program for computer science and engineering students.</p>
        </ExpandableEntry>
      </section>

      <section aria-labelledby="projects-title">
        <h2 id="projects-title">Projects</h2>
        <ExpandableEntry logo="/logos/turnbook.svg" title="Turnbook" subtitle="Spaced repetition for Rubik’s Cube algorithms" date="December 2026">
          <p>Build a deck from the one-look OLL cases you know, save your preferred algorithms, and practice on a physical cube. Rate each solve to schedule your next review.</p>
          <p><a href="/projects/turnbook/index.html">Open the OLL trainer</a></p>
        </ExpandableEntry>
        <ExpandableEntry logo="/logos/boxart.webp" title="BoxArt" subtitle="Game review app" date="November 2026–present">
          <p>Built a Letterboxd-style game review app with a 27-endpoint REST API. Cached 1,100+ games in Postgres, cutting lookups from 200–500 ms to under 10 ms.</p>
          <p>Used transactions and row locking to keep concurrent list edits consistent. Wrote 161 tests against a real Postgres database and set up GitHub Actions to run them on every pull request.</p>
          <p>I’m migrating the API to AWS Lambda and API Gateway using AWS SAM and OIDC-based deployments.</p>
        </ExpandableEntry>
        <ExpandableEntry logo="/logos/riot-games.svg" title="Player Signals" award="2nd place" subtitle="Riot Games hackathon" date="November 2026">
          <p>Built the simulator for our team’s LLM pipeline, which turns player feedback into tested balance patches. It runs up to 10,000 seeded battles per patch to measure changes in win rates and is covered by 41 tests.</p>
        </ExpandableEntry>
        <ExpandableEntry logo="/logos/brandline.webp" title="BrandLine" subtitle="Brand guideline auditing tool" date="March 2026">
          <p>Built an app that uses Gemini to turn guideline PDFs into rules, then scores designs using weighted checks for color, typography, and copy. Wrote 60 unit tests for the checks.</p>
        </ExpandableEntry>
        <ExpandableEntry logo="/logos/nationwide.svg" title="SIAM2I Quantathon" award="1st place" subtitle="Nationwide Insurance Quantathon" date="March 2025">
          <p><a href="https://www.youtube.com/watch?v=4dQUfS9YN8w">Watch our Quantathon presentation</a></p>
        </ExpandableEntry>
        <ExpandableEntry logo="/logos/purdue.svg" title="EyeDentify" date="February 2025" award="1st place" subtitle="Boilermake XII, Roboflow track">
          <p>Built a computer-vision app that detects signs of eye strain from a live webcam, with blink detection and break reminders.</p>
          <p><a href="https://devpost.com/software/eyedentify-3leky5">View the Devpost project</a></p>
        </ExpandableEntry>
      </section>
    </main>
  );
}
