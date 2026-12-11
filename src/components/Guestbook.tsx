"use client";

import { useEffect, useRef, useState } from "react";
import { CELL, FISH_SIGNED_EVENT, SEGMENTS, SPACING, drawCells, lookFor, rasterizeFish, type Cell, type SignedFish } from "@/lib/koi";

const DATE = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

// A still picture of one signed fish, head right, so the admin can see what they're deleting.
const THUMB_SCALE = 2;
const THUMB_W = Math.ceil(((SEGMENTS - 1 + 3.2) * SPACING * THUMB_SCALE + 2 * CELL) / CELL) * CELL;
const THUMB_H = Math.ceil((56 * THUMB_SCALE) / CELL) * CELL;
function FishThumb({ fish }: { fish: SignedFish }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current, ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = THUMB_W * dpr;
    canvas.height = THUMB_H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const headX = THUMB_W - CELL, cols = THUMB_W / CELL, cells = new Map<number, Cell>();
    rasterizeFish({
      spine: Array.from({ length: SEGMENTS }, (_, k) => ({ x: headX - k * SPACING * THUMB_SCALE, y: THUMB_H / 2 })),
      angle: 0, speed: 0, scale: THUMB_SCALE, depth: 1, phase: 0, still: true, ...lookFor(fish),
    }, cells, cols);
    drawCells(ctx, cells, cols);
  }, [fish]);
  return <canvas ref={ref} className="guestbook-fish" style={{ width: THUMB_W, height: THUMB_H }} aria-label={`${fish.name}’s fish`} />;
}

// Everyone who signed, newest first. With admin, asks for the password and adds delete buttons.
export default function Guestbook({ entries, admin = false }: { entries: SignedFish[]; admin?: boolean }) {
  const [list, setList] = useState(entries);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const onSigned = (e: Event) => setList(l => [(e as CustomEvent<SignedFish>).detail, ...l]);
    window.addEventListener(FISH_SIGNED_EVENT, onSigned);
    if (admin) setPassword(sessionStorage.getItem("fish-admin") ?? "");
    return () => window.removeEventListener(FISH_SIGNED_EVENT, onSigned);
  }, [admin]);

  const remove = async (fish: SignedFish) => {
    if (!confirm(`Delete ${fish.name}’s fish?`)) return;
    setError("");
    const res = await fetch(`/api/fish/${fish.id}`, { method: "DELETE", headers: { "x-admin-password": password } });
    if (!res.ok) { setError((await res.json().catch(() => null))?.error ?? "Delete failed."); return; }
    sessionStorage.setItem("fish-admin", password);
    setList(l => l.filter(f => f.id !== fish.id));
  };

  return (
    <>
      {admin && (
        <label className="maker-field">
          <span>Admin password</span>
          <input type="password" value={password} onChange={e => setPassword(e.target.value)} />
          {error && <p className="maker-error">{error}</p>}
        </label>
      )}
      {list.length === 0 ? (
        <p className="guestbook-empty">No fish yet. Be the first to sign!</p>
      ) : (
        <ul className="guestbook">
          {list.map(f => (
            <li key={f.id}>
              {admin && <FishThumb fish={f} />}
              <div>
                <strong>{f.name}</strong>
                {f.message && <p>{f.message}</p>}
              </div>
              <span className="date">{DATE.format(new Date(f.created_at))}</span>
              {admin && <button type="button" className="fish-toggle" onClick={() => remove(f)}>Delete</button>}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
