"use client";

import { type CSSProperties, type SetStateAction, useEffect, useRef, useState } from "react";
import { formatDate, ranked } from "@/components/ConcertMap";
import { cards, piles, stackFrom } from "@/data/cards";
import { experience, interests, projects } from "@/data/sections";
import { createDotStage, PILE, pileLayout, type Scene } from "@/lib/dotStage";

type Pile = (typeof piles)[number];

// Experience, projects and interests. The landscape's dots rearrange into a scene, with plain text beside or above it.
// `route` is the section, plus the open entry or interest: "projects/boxart".

type Props = { artRef: React.RefObject<HTMLElement | null>; route: string; leaving: boolean; onClosed: () => void; onOpen: (route: string) => void; onBack: () => void };

const interestFor = (item?: string) => interests.find(x => x.id === item) ?? interests[0];

export default function DotSection({ artRef, route, leaving, onClosed, onOpen, onBack }: Props) {
  const [section, item] = route.split("/");
  const entries = section === "projects" ? projects : experience;
  const job = section === "experience" ? experience.find(e => e.id === item) : undefined;
  const entry = section === "projects" ? projects.find(e => e.id === item) : job;
  const nextJob = job && experience[(experience.indexOf(job) + 1) % experience.length];
  const interest = interestFor(item);
  // Concerts and cards are browsed one at a time, with a caption and a dot for each below.
  const onCards = interest.id === "cards";
  const browsing = section === "interests" && (interest.id === "concerts" || onCards) && !leaving;
  const [showIndex, setShowIndex] = useState(0);
  // Both piles are shown side by side, each with its own card on top; the caption and arrows go with the chosen one.
  const [pile, setPile] = useState<Pile>("childhood");
  const [tops, setTops] = useState<Record<Pile, number>>({ childhood: 0, recently: 0 });
  const pileCards = cards.filter(c => c.pile === pile);
  const stacks = piles.map(p => stackFrom(cards.filter(c => c.pile === p)[tops[p]].id)), layout = pileLayout(stacks);
  const show = ranked[showIndex];
  const photos = !browsing || onCards ? [] : show.photos;
  const scene: Scene = section === "experience" ? job?.scene ?? "mountains" : section === "projects" ? "galaxy" : interest.id === "concerts" ? `concerts/${show.id}` : interest.id === "cards" ? `cards/${stacks.map(s => s[0].id).join("/")}` : interest.id;
  const browser = onCards
    ? { label: `Cards from ${pile}`, index: tops[pile], setIndex: (v: SetStateAction<number>) => setTops(t => ({ ...t, [pile]: typeof v === "function" ? v(t[pile]) : v })), items: pileCards.map(c => ({ id: c.id, title: c.name, label: c.name, detail: `${c.set}, $${c.value.toFixed(2)}` })) }
    : { label: "Concerts", index: showIndex, setIndex: setShowIndex, items: ranked.map(s => ({ id: s.id, title: s.artist, detail: `${formatDate(s.date)}${s.tentative ? " (date to confirm)" : ""}, ${s.venue}, ${s.city}`, label: `${s.artist}, ${formatDate(s.date)}` })) };
  const shown = browser.items[browser.index];

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const markersRef = useRef<HTMLDivElement>(null);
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
      const markers = markersRef.current;
      if (!markers) return;
      const visible = now === propsRef.current.scene && shown > 0.75;
      markers.style.opacity = visible ? String(shown * 4 - 3) : "0";
      markers.style.visibility = visible ? "" : "hidden";
      if (!visible) return;
      const real = markers.querySelector<HTMLElement>(".photo-window");
      if (real) {
        const [left, top] = place(0, 2), [right, bottom] = place(1, 2);
        Object.assign(real.style, { left: `${left}px`, top: `${top}px`, width: `${right - left}px`, height: `${bottom - top}px` });
      }
      const buttons = markers.querySelectorAll<HTMLButtonElement>(":scope > button");
      buttons.forEach((button, i) => {
        const [x, y] = place(i, buttons.length);
        button.style.translate = `${x}px ${y}px`;
        if (now === "mountains") {
          button.style.setProperty("--anchor", `${x}px`);
          if (i === 0) textRef.current?.style.setProperty("--summit", `${y}px`);
        }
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

  const browse = (step: -1 | 1) => browser.setIndex(i => (i + step + browser.items.length) % browser.items.length);
  useEffect(() => {
    if (!browsing) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "ArrowLeft") browse(-1); if (e.key === "ArrowRight") browse(1); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [browsing, onCards, pile]);

  // Dragging moves the window; a click or tap goes to the next show.
  const pressedAt = useRef([0, 0]);
  const movePhotoWindow = (e: React.PointerEvent<HTMLElement>) => {
    if (e.type === "pointerdown") pressedAt.current = [e.clientX, e.clientY];
    const box = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--x", `${e.clientX - box.left}px`);
    e.currentTarget.style.setProperty("--y", `${e.clientY - box.top}px`);
  };

  const highlight = (id: string, active: boolean) =>
    markersRef.current?.querySelector(`[data-id="${id}"]`)?.classList.toggle("is-near", active);

  return (
    <div className={`section section-${job ? "job" : section}`}>
      <canvas ref={canvasRef} role="img" aria-label={section === "experience" ? job?.picture ?? "Dotted mountains above the clouds at dawn" : section === "projects" ? "A dotted galaxy, turning slowly" : onCards && browsing ? `My two piles of cards, childhood and recently, drawn in dots, with ${stacks[0][0].name} and ${stacks[1][0].name} on top` : !photos.length ? interest.picture : `My photos from ${show.artist} at ${show.venue}, drawn in dots`} />
      {/* Shortcuts for pointers; the list has the same entries for keyboards and screen readers. */}
      <div key={scene} ref={markersRef} className="section-markers" aria-hidden="true" style={{ visibility: "hidden" }}>
        {(scene === "mountains" || scene === "galaxy") && !leaving && entries.map(p => (
          <button key={p.id} type="button" tabIndex={-1} data-id={p.id} className={p.id === entry?.id ? "is-open" : undefined} onClick={() => onOpen(`${section}/${p.id}`)}>
            {section === "experience" ? <Flag /> : <svg viewBox="-5.5 -5.5 11 11">{STAR.map(([x, y]) => <circle key={`${x},${y}`} cx={x} cy={y} r={0.46 - 0.05 * (Math.abs(x) + Math.abs(y))} />)}</svg>}
            <span>{p.name}</span>
          </button>
        ))}
        {/* The real photos, seen through a square that follows the pointer, as on the opening page. It starts on the first one. */}
        {photos.length > 0 && (
          <div className="photo-window" onPointerMove={movePhotoWindow} onPointerDown={movePhotoWindow}
            onClick={e => { if (Math.hypot(e.clientX - pressedAt.current[0], e.clientY - pressedAt.current[1]) < 8) browse(1); }}
            style={{ "--x": `${(50 * photos[0].width) / photos[0].height / photos.reduce((sum, p) => sum + p.width / p.height, 0)}%` } as CSSProperties}>
            <div>{photos.map(p => <img key={p.src} src={p.src} alt="" draggable={false} style={{ flex: (100 * p.width) / p.height }} />)}</div>
          </div>
        )}
        {/* The card piles the same way, with their names above. A click on the other pile picks it; on the chosen one, turns its top card. */}
        {browsing && onCards && (
          <div className="photo-window" onPointerMove={movePhotoWindow} onPointerDown={movePhotoWindow}
            onClick={e => {
              if (Math.hypot(e.clientX - pressedAt.current[0], e.clientY - pressedAt.current[1]) >= 8) return;
              const clicked = (e.target as HTMLElement).closest<HTMLElement>("[data-pile]")?.dataset.pile as Pile | undefined;
              if (clicked && clicked !== pile) setPile(clicked); else browse(1);
            }}
            style={{ "--x": `${(100 * (layout[0].cards[0].x + layout[0].cards[0].w / 2)) / layout.reduce((sum, slot) => sum + slot.width + PILE.gap, -PILE.gap)}%`, "--y": "54%" } as CSSProperties}>
            <div style={{ gap: `${PILE.gap / 9}cqh` }}>
              {layout.map((slot, i) => (
                <div key={piles[i]} data-pile={piles[i]} className="card-pile" style={{ flex: slot.width }}>
                  {stacks[i].map((c, k) => ({ c, at: slot.cards[k] })).reverse().map(({ c, at }) => (
                    <img key={c.id} src={c.src} alt="" draggable={false} style={{ left: `${(100 * at.x) / slot.width}%`, top: `${at.y / 9}%`, height: `${at.h / 9}%` }} />
                  ))}
                </div>
              ))}
            </div>
            <div className="pile-labels" style={{ gap: `${PILE.gap / 9}cqh` }}>
              {layout.map((slot, i) => (
                <button key={piles[i]} type="button" tabIndex={-1} aria-pressed={piles[i] === pile} style={{ flex: slot.width }}
                  onClick={e => { e.stopPropagation(); setPile(piles[i]); }}>{piles[i]}</button>
              ))}
            </div>
          </div>
        )}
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
                <p className="section-links">
                  {onCards && piles.map(p => <button key={p} type="button" aria-pressed={p === pile} onClick={() => setPile(p)}>{p}</button>)}
                  {interest.links}{interest.goto && <button type="button" onClick={() => onOpen(interest.goto!.route)}>{interest.goto.label}</button>}<button type="button" onClick={onBack}>back</button></p>
              </div>
            </>
          ) : entry ? (
            <div key={entry.id} className="section-story">
              <h2>{entry.name}</h2>
              <p className="section-role">{entry.role}<br />{entry.award && `${entry.award}, `}{entry.date}</p>
              <p className="section-words">{entry.story}</p>
              <p className="section-links">
                {entry.links}
                <span className="section-links">
                  {nextJob && <button type="button" aria-label={`Next experience, ${nextJob.name}`} onClick={() => onOpen(`experience/${nextJob.id}`)}>next</button>}
                  <button type="button" onClick={onBack}>close</button>
                </span>
              </p>
            </div>
          ) : (
            <div className="section-story">
              <h2 className="section-hidden">{section}</h2>
              <ul className="section-list">
                {entries.map(e => (
                  <li key={e.id}>
                    <button type="button" data-id={e.id} onClick={() => { highlight(e.id, false); onOpen(`${section}/${e.id}`); }}
                      onPointerEnter={() => highlight(e.id, true)} onPointerLeave={() => highlight(e.id, false)}
                      onFocus={() => highlight(e.id, true)} onBlur={() => highlight(e.id, false)}>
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
      {browsing && (
        <div className="show-caption">
          <div key={shown.id} aria-live="polite">
            <h2>{shown.title}</h2>
            <p className="section-role">{shown.detail}</p>
          </div>
          <div className="show-dots" role="group" aria-label={browser.label}>
            {browser.items.map((x, i) => <button key={x.id} type="button" aria-label={x.label} aria-pressed={i === browser.index} onClick={() => browser.setIndex(i)} />)}
          </div>
        </div>
      )}
      {section === "projects" && !leaving && <a className="section-credit" href="https://www.eso.org/public/images/eso9845d/">galaxy from a photo by ESO</a>}
      {job && !leaving && <a className="section-credit" href={job.credit.href}>from a photo by {job.credit.by}</a>}
    </div>
  );
}

// A four-pointed sparkle, made of dots like everything else.
const STAR = Array.from({ length: 121 }, (_, i) => [i % 11 - 5, Math.floor(i / 11) - 5]).filter(([x, y]) => (x === 0 || y === 0) || Math.abs(x) + Math.abs(y) <= 2);

// Keep the foot of the pole on the ridge as the pennant grows.
function Flag() {
  return (
    <svg viewBox="0 0 44 44">
      {Array.from({ length: 10 }, (_, i) => <circle key={i} cx="22" cy={44 - i * 3.5} r="1.5" />)}
      {[2, 4, 5, 3, 1].map((width, row) =>
        Array.from({ length: width }, (_, i) => <circle key={row * 5 + i} cx={25.5 + i * 3.5} cy={12.5 + row * 3.5} r="1.5" />)
      )}
    </svg>
  );
}
