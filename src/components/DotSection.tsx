"use client";

import { useEffect, useRef } from "react";
import { experience, interests, projects } from "@/data/sections";
import { createDotStage, starSpot, type Scene } from "@/lib/dotStage";

// Experience, projects and interests. The landscape's dots rearrange into a scene, with plain text beside or above it.
// `route` is the section, plus the open entry or interest: "projects/boxart".

type Props = { artRef: React.RefObject<HTMLElement | null>; route: string; leaving: boolean; onClosed: () => void; onOpen: (route: string) => void; onBack: () => void };

const interestFor = (item?: string) => interests.find(x => x.id === item) ?? interests[0];

export default function DotSection({ artRef, route, leaving, onClosed, onOpen, onBack }: Props) {
  const [section, item] = route.split("/");
  const entries = section === "projects" ? projects : experience;
  const entry = section === "interests" ? undefined : entries.find(e => e.id === item);
  const interest = interestFor(item);
  const scene: Scene = section === "experience" ? "mountains" : section === "projects" ? "galaxy" : interest.id;

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const starsRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Awaited<ReturnType<typeof createDotStage>>>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const propsRef = useRef({ scene, leaving, onClosed });
  propsRef.current = { scene, leaving, onClosed };

  // Follows the section: rearranges the dots, or sends them home.
  const follow = () => {
    const { scene, leaving } = propsRef.current;
    if (leaving) stageRef.current?.leave(() => propsRef.current.onClosed());
    else stageRef.current?.show(scene);
  };

  useEffect(() => {
    const art = artRef.current, canvas = canvasRef.current;
    if (!art || !canvas) return;
    let stopped = false;
    createDotStage(canvas, art, (place, shown, now) => {
      const stars = starsRef.current;
      if (!stars) return;
      stars.style.opacity = now === "galaxy" ? `${Math.max(0, shown * 4 - 3)}` : "0";
      stars.style.visibility = now === "galaxy" && shown > 0.75 ? "" : "hidden";
      [...stars.children].forEach((star, i) => {
        const [x, y] = place(...starSpot(i, projects.length));
        (star as HTMLElement).style.translate = `${x}px ${y}px`;
      });
    }).then(stage => {
      if (stopped) return stage?.destroy();
      if (!stage) return;
      stageRef.current = stage;
      // The same dots are drawn here now, so the landscape's own canvas can go.
      art.style.visibility = "hidden";
      follow();
    });
    return () => {
      stopped = true;
      stageRef.current?.destroy();
      stageRef.current = null;
      art.style.visibility = "";
    };
  }, [artRef]);

  useEffect(() => {
    if (leaving && !stageRef.current) onClosed();
    else follow();
  }, [scene, leaving]);

  // Keeps keyboard and screen reader users with the text that just changed.
  useEffect(() => { if (section !== "interests" && !leaving) textRef.current?.focus({ preventScroll: true }); }, [section, item, leaving]);

  return (
    <div className={`section section-${section}`}>
      <canvas ref={canvasRef} role="img" aria-label={section === "experience" ? "Dotted mountains above the clouds at dawn" : section === "projects" ? "A dotted galaxy, turning slowly" : interest.picture} />
      {/* Shortcuts for pointers; the list has the same entries for keyboards and screen readers. */}
      <div ref={starsRef} className="section-stars" aria-hidden="true" style={{ visibility: "hidden" }}>
        {section === "projects" && !leaving && projects.map(p => (
          <button key={p.id} type="button" tabIndex={-1} data-id={p.id} className={p.id === entry?.id ? "is-open" : undefined} onClick={() => onOpen(`projects/${p.id}`)}>
            <svg viewBox="-5.5 -5.5 11 11">{STAR.map(([x, y]) => <circle key={`${x},${y}`} cx={x} cy={y} r={0.46 - 0.05 * (Math.abs(x) + Math.abs(y))} />)}</svg>
            <span>{p.name}</span>
          </button>
        ))}
      </div>
      {!leaving && (
        <div key={section} className="section-text" ref={textRef} tabIndex={-1}>
          {section === "interests" ? (
            <>
              <div className="section-tabs">
                {interests.map(x => <button key={x.id} type="button" aria-pressed={x === interest} onClick={() => onOpen(`interests/${x.id}`)}>{x.name}</button>)}
              </div>
              <div key={interest.id} className="section-story" aria-live="polite">
                <p className="section-words">{interest.text}</p>
                <p className="section-links">{interest.links}{interest.goto && <button type="button" onClick={() => onOpen(interest.goto!.route)}>{interest.goto.label}</button>}<button type="button" onClick={onBack}>back</button></p>
              </div>
            </>
          ) : entry ? (
            <div key={entry.id} className="section-story">
              <h2>{entry.name}</h2>
              <p className="section-role">{entry.role}<br />{entry.award && `${entry.award}, `}{entry.date}</p>
              <p className="section-words">{entry.story}</p>
              <p className="section-links">{entry.links}<button type="button" onClick={onBack}>close</button></p>
            </div>
          ) : (
            <div className="section-story">
              <h2 className="section-hidden">{section}</h2>
              <ul className="section-list">
                {entries.map(e => (
                  <li key={e.id}>
                    <button type="button" data-id={e.id} onClick={() => onOpen(`${section}/${e.id}`)}
                      onPointerEnter={() => starsRef.current?.querySelector(`[data-id="${e.id}"]`)?.classList.add("is-near")}
                      onPointerLeave={() => starsRef.current?.querySelector(".is-near")?.classList.remove("is-near")}>
                      <span>{e.name}</span><span>{e.date}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <p className="section-links"><button type="button" onClick={onBack}>back</button></p>
            </div>
          )}
        </div>
      )}
      {section === "projects" && !leaving && <a className="section-credit" href="https://www.eso.org/public/images/eso9845d/">galaxy from a photo by ESO</a>}
    </div>
  );
}

// A four-pointed sparkle, made of dots like everything else.
const STAR = Array.from({ length: 121 }, (_, i) => [i % 11 - 5, Math.floor(i / 11) - 5]).filter(([x, y]) => (x === 0 || y === 0) || Math.abs(x) + Math.abs(y) <= 2);
