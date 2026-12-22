"use client";

import { type CSSProperties, useEffect, useRef, useState } from "react";
import { formatDate, shows } from "@/components/ConcertMap";

// Favorites first; the rest are in no particular order. Travis Scott has no photos, so it goes last.
const order = [
  "show-16", // Porter Robinson at Zedd in the Park
  "show-19", // Zedd at Zedd in the Park
  "show-13", // Tiffany Day
  "show-20", // glaive
  "show-7", // TWICE at Lollapalooza 2025
  "show-17", // Ninajirachi
  "show-14", // LE SSERAFIM
  "show-12", // Joji
  "show-4", // Steve Lacy
  "show-10", // TWICE
  "show-1", // Bastille
  "show-18", // Baby Keem
  "show-8", // d4vd
  "show-3", // The Kid LAROI, 2023
  "show-15", // Frost Children
  "show-6", // Games We Play
  "show-11", // The Kid LAROI, 2024
  "show-9", // The Living Tombstone
  "show-2", // The Kid LAROI, 2022
  "show-5", // Travis Scott
];
const ranked = order.map(id => shows.find(show => show.id === id)!);

export default function ConcertSpotlight() {
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState<"back" | "forward">("forward");
  const touchX = useRef<number | null>(null);
  const show = ranked[index];

  function go(step: -1 | 1) {
    const next = index + step;
    if (next < 0 || next >= ranked.length) return;
    setDirection(step < 0 ? "back" : "forward");
    setIndex(next);
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.target as HTMLElement).closest("input, textarea, select")) return;
      if (event.key === "ArrowLeft") go(-1);
      if (event.key === "ArrowRight") go(1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Photos share one row at the same height; the row's total aspect ratio caps how wide it gets.
  const rowRatio = show.photos.reduce((sum, photo) => sum + photo.width / photo.height, 0);
  return (
    <div className="spotlight"
      onTouchStart={event => { touchX.current = event.touches[0].clientX; }}
      onTouchEnd={event => {
        if (touchX.current === null) return;
        const dx = event.changedTouches[0].clientX - touchX.current;
        touchX.current = null;
        if (Math.abs(dx) > 50) go(dx > 0 ? -1 : 1);
      }}>
      <div className="spotlight-head">
        <div key={show.id} className="spotlight-copy" data-direction={direction} aria-live="polite">
          <p><time dateTime={show.date}>{formatDate(show.date)}</time>{show.tentative && " (date to confirm)"}{show.event && ` · ${show.event}`}</p>
          <h2>{show.artist}</h2>
          <p>{show.venue} · {show.city}</p>
        </div>
        <nav className="spotlight-nav" aria-label="Browse concerts">
          <button onClick={() => go(-1)} disabled={index === 0} aria-label="Previous concert">←</button>
          <span>{index + 1} / {ranked.length}</span>
          <button onClick={() => go(1)} disabled={index === ranked.length - 1} aria-label="Next concert">→</button>
        </nav>
      </div>
      <div key={show.id} className="spotlight-photos" data-direction={direction}
        style={{ "--row": rowRatio, "--gaps": Math.max(0, show.photos.length - 1) } as CSSProperties}>
        {show.photos.length
          ? show.photos.map(photo =>
            <img key={photo.src} src={photo.src} width={photo.width} height={photo.height}
              style={{ flexGrow: (100 * photo.width) / photo.height }} alt={`My photo from ${show.artist} at ${show.venue}`} />)
          : <p className="spotlight-empty">No photos from this one.</p>}
      </div>
    </div>
  );
}
