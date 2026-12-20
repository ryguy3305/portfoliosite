"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import DotSection from "@/components/DotSection";
import PeoplePond from "@/components/PeoplePond";
import { playDotScene } from "@/lib/dotScene";

// A dotted tree with a square window that follows the pointer and shows the real photo around it.
// Clicking the name fills in the rest of the scene with dots, which then turn to color.
// The scene then dims, the name moves up, and the bio appears below it. A click during the scene skips ahead.
// After that, the address's hash says where you are: #bio, #people, #experience, #projects/boxart, #interests/games.

const TOP = ["bio", "people", "experience", "projects", "interests"];
const readRoute = () => {
  const route = window.location.hash.slice(1);
  return TOP.includes(route.split("/")[0]) ? route : "";
};
// Runs before the first paint in the browser; there's nothing to do on the server.
const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;

export default function StartPage() {
  const [route, setRoute] = useState(""); // "" is the opening page
  const [playing, setPlaying] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const photoRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const artRef = useRef<HTMLDivElement>(null);
  const startedRef = useRef(false);
  const skipRef = useRef<() => void>(null);

  const top = route.split("/")[0];
  const wanted = top === "people" ? "people" : top && top !== "bio" ? "section" : null;
  // The scene over the landscape. It stays until its dots are back, and only then can another kind open.
  const [scene, setScene] = useState<"people" | "section" | null>(null);
  const lastRoute = useRef("");
  if (wanted === "section") lastRoute.current = route;
  useEffect(() => { if (!scene && wanted) setScene(wanted); }, [scene, wanted]);

  // A modal dialog keeps focus and clicks off the old homepage behind it.
  const openDialog = () => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.matches(":modal")) {
      dialog.close();
      dialog.showModal();
      dialog.focus(); // not the name, which would open looking selected
    }
  };

  useBeforePaint(() => {
    openDialog();
    const sync = () => {
      const next = readRoute();
      setRoute(next);
      setPlaying(false);
      if (!next) { skipRef.current?.(); startedRef.current = false; }
      else if (!startedRef.current && canvasRef.current) {
        startedRef.current = true;
        playDotScene(canvasRef.current, true);
      }
    };
    sync();
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);

  // Going deeper adds a step for the browser's back button; switching between entries or interests doesn't.
  const go = (next: string) => {
    const sideways = route.includes("/") ? next.split("/")[0] === top : top === "interests" && next.startsWith("interests/");
    if (sideways) window.history.replaceState(window.history.state, "", `#${next}`);
    else window.history.pushState({ deeper: true }, "", `#${next}`);
    setRoute(next);
  };
  const back = () => {
    if (!route || route === "bio") return;
    if (window.history.state?.deeper) return window.history.back();
    const parent = route.includes("/") && top !== "interests" ? top : "bio";
    window.history.replaceState(null, "", `#${parent}`);
    setRoute(parent);
  };

  const play = async () => {
    if (!canvasRef.current || startedRef.current) return;
    startedRef.current = true;
    const { done, skip } = await playDotScene(canvasRef.current);
    skipRef.current = skip;
    setPlaying(true);
    await done;
    skipRef.current = null;
    if (!startedRef.current || readRoute()) return; // left in the meantime
    setPlaying(false);
    go("bio");
  };

  const moveWindow = (e: React.PointerEvent) => {
    const el = photoRef.current;
    if (!el) return;
    const box = el.getBoundingClientRect();
    el.style.setProperty("--x", `${e.clientX - box.left}px`);
    el.style.setProperty("--y", `${e.clientY - box.top}px`);
  };

  return (
    <dialog ref={dialogRef} tabIndex={-1} open className={`start ${playing ? "start-playing" : top === "bio" ? "start-about-open" : top === "people" ? "start-people-open" : top ? "start-section-open" : "start-opening"}`} aria-label="Ryan Jackman"
      onClick={() => skipRef.current?.()} onPointerMove={moveWindow} onPointerDown={moveWindow}
      onKeyDown={e => { if (e.key !== "Escape" || e.defaultPrevented) return; e.preventDefault(); back(); }}
      onCancel={e => { e.preventDefault(); back(); }} onClose={openDialog}>
      <div ref={artRef} className="start-art">
        <img className="start-dots" src="/start/tree-dots.svg" alt="Dotted picture of a tree in blossom" draggable={false} />
        <div ref={photoRef} className="start-window">
          <img src="/start/tree.webp" alt="" draggable={false} />
        </div>
        <canvas ref={canvasRef} aria-hidden="true" />
      </div>
      {scene === "people" && <PeoplePond artRef={artRef} leaving={wanted !== "people"} onClosed={() => setScene(null)} />}
      {scene === "section" && <DotSection artRef={artRef} route={lastRoute.current} leaving={wanted !== "section"} onClosed={() => setScene(null)} onOpen={go} onBack={back} />}
      <h1 className="start-name">
        {!route && !playing ? <button type="button" onClick={play}>Ryan Jackman</button> : "Ryan Jackman"}
      </h1>
      {top === "bio" && (
        <div className="start-about">
          <p>I study computer science & engineering at Ohio State, where I’ll graduate in May 2027. Most of my time goes to running OHI/O, our hackathon program, and helping teach a class on software startups.</p>
          <div className="start-sections">
            {["experience", "projects", "interests", "people"].map(name => <button key={name} type="button" onClick={() => go(name)}>{name}</button>)}
          </div>
          <nav aria-label="Contact and profiles">
            <a href="mailto:jackman.55@osu.edu">Email</a>
            <a href="https://github.com/ryguy3305">GitHub</a>
            <a href="https://www.linkedin.com/in/rcjackman/">LinkedIn</a>
            <a href="/ryanjackmanresume.pdf">Résumé</a>
          </nav>
        </div>
      )}
      {top === "people" && (
        <div className="start-people">
          <p>I tend to get pretty lucky. The luckiest I’ve been is the people I’ve gotten to spend time with. Some of them left a fish.</p>
          <p className="start-people-links"><Link href="/sign">add yours</Link><button type="button" onClick={back}>back</button></p>
        </div>
      )}
    </dialog>
  );
}
