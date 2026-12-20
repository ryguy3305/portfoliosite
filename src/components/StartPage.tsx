"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import PeoplePond from "@/components/PeoplePond";
import { playDotScene } from "@/lib/dotScene";

// A dotted tree with a square window that follows the pointer and shows the real photo around it.
// Clicking the name fills in the rest of the scene with dots, which then turn to color.
// The scene then dims, the name moves up, and the description appears below it. A click during the scene skips ahead.

const STATE_CLASS = { open: "", playing: "start-playing", about: "start-about-open", people: "start-people-open", leaving: "start-leaving", gone: "" };

// Remembered across in-site navigation, so “← Ryan Jackman” links skip the start page. A reload shows it again.
let entered = false;

export default function StartPage() {
  const [state, setState] = useState<"open" | "playing" | "about" | "people" | "leaving" | "gone">(entered ? "gone" : "open");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const photoRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // Stays mounted after leaving “people” until its dots are back in the landscape.
  const [pond, setPond] = useState(false);
  const artRef = useRef<HTMLDivElement>(null);
  const startedRef = useRef(false);
  const skipRef = useRef<() => void>(null);

  // A modal dialog keeps focus and clicks off the homepage behind it.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.matches(":modal")) {
      dialog.close();
      dialog.showModal();
      dialog.focus(); // not the name, which would open looking selected
    }
  }, []);

  if (state === "gone") return null;

  // Esc still opens the old homepage until the sections are built.
  const enter = () => {
    entered = true;
    setState("leaving");
    setTimeout(() => setState("gone"), 400);
  };

  const play = async () => {
    if (!canvasRef.current || startedRef.current) return;
    startedRef.current = true;
    const { done, skip } = await playDotScene(canvasRef.current);
    skipRef.current = skip;
    setState("playing");
    await done;
    setState(now => (now === "playing" ? "about" : now));
  };

  const openPeople = () => {
    setPond(true);
    setState("people");
  };
  const closePeople = () => setState("about");

  const moveWindow = (e: React.PointerEvent) => {
    const el = photoRef.current;
    if (!el) return;
    const box = el.getBoundingClientRect();
    el.style.setProperty("--x", `${e.clientX - box.left}px`);
    el.style.setProperty("--y", `${e.clientY - box.top}px`);
  };

  return (
    <dialog ref={dialogRef} tabIndex={-1} open className={`start ${STATE_CLASS[state]}`} aria-label="Start page" onClick={() => skipRef.current?.()} onPointerMove={moveWindow} onPointerDown={moveWindow} onCancel={e => { e.preventDefault(); if (state === "people") closePeople(); else enter(); }}>
      <div ref={artRef} className="start-art">
        <img className="start-dots" src="/start/tree-dots.svg" alt="Dotted picture of a tree in blossom" draggable={false} />
        <div ref={photoRef} className="start-window">
          <img src="/start/tree.webp" alt="" draggable={false} />
        </div>
        <canvas ref={canvasRef} aria-hidden="true" />
      </div>
      {pond && <PeoplePond artRef={artRef} leaving={state !== "people"} onClosed={() => setPond(false)} />}
      <h1 className="start-name">
        {state === "open" ? <button type="button" onClick={play}>Ryan Jackman</button> : "Ryan Jackman"}
      </h1>
      {state === "about" && (
        <div className="start-about">
          <p>I study computer science & engineering at Ohio State, where I’ll graduate in May 2027. Most of my time goes to running OHI/O, our hackathon program, and helping teach a class on software startups.</p>
          {/* Only “people” opens something so far. */}
          <div className="start-sections">
            {["experience", "projects", "interests", "people"].map(name => <button key={name} type="button" onClick={name === "people" ? openPeople : undefined}>{name}</button>)}
          </div>
          <nav aria-label="Contact and profiles">
            <a href="mailto:jackman.55@osu.edu">Email</a>
            <a href="https://github.com/ryguy3305">GitHub</a>
            <a href="https://www.linkedin.com/in/rcjackman/">LinkedIn</a>
            <a href="/ryanjackmanresume.pdf">Résumé</a>
          </nav>
        </div>
      )}
      {state === "people" && (
        <div className="start-people">
          <p>I tend to get pretty lucky. The luckiest I’ve been is the people I’ve gotten to spend time with. Some of them left a fish.</p>
          <p className="start-people-links"><Link href="/sign">add yours</Link><button type="button" onClick={closePeople}>back</button></p>
        </div>
      )}
    </dialog>
  );
}
