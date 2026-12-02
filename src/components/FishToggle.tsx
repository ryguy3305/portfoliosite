"use client";

import { useEffect, useState } from "react";

// Shared on/off switch for the pond background; KoiPond listens for FISH_EVENT.
export const FISH_EVENT = "fish-change";

export function readFishPref() {
  try { return localStorage.getItem("fish") !== "off"; } catch { return true; }
}

export default function FishToggle({ className = "" }: { className?: string }) {
  const [on, setOn] = useState<boolean | null>(null);

  useEffect(() => {
    setOn(readFishPref());
    const onChange = (e: Event) => setOn((e as CustomEvent<boolean>).detail);
    window.addEventListener(FISH_EVENT, onChange);
    return () => window.removeEventListener(FISH_EVENT, onChange);
  }, []);

  const toggle = () => {
    const next = !on;
    try { localStorage.setItem("fish", next ? "on" : "off"); } catch {}
    window.dispatchEvent(new CustomEvent(FISH_EVENT, { detail: next }));
  };

  // Hidden until the saved preference is read, so the label never flips on load.
  return (
    <button type="button" className={`fish-toggle ${className}`} onClick={toggle} style={on === null ? { visibility: "hidden" } : undefined}>
      {on === false ? "Turn on fish" : "Turn off fish"}
    </button>
  );
}
