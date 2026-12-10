"use client";

import { useEffect, useState } from "react";
import { FISH_SIGNED_EVENT, type SignedFish } from "@/lib/koi";

const DATE = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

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
