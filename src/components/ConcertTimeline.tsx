"use client";

import { type CSSProperties, useState } from "react";
import concerts from "@/data/concerts.json";

type Show = Omit<(typeof concerts)[number], "photo"> & { photo: string | null };
const shows: Show[] = [...concerts].sort((a, b) => a.date.localeCompare(b.date));
const cities = Array.from(new Set(shows.map(show => show.city))).map(name => {
  const stops = shows.filter(show => show.city === name);
  const { longitude, latitude } = stops[0];
  return { name, stops, x: (longitude! + 125) * 8, y: (50 - latitude!) * 10 };
});
const firstPhoto = Math.max(0, shows.findIndex(show => show.photo));

function formatDate(date: string) {
  return new Date(`${date}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export default function ConcertTimeline() {
  const [index, setIndex] = useState(firstPhoto);
  const [previousIndex, setPreviousIndex] = useState<number | null>(null);
  const [cityMenu, setCityMenu] = useState<string | null>(null);
  const show = shows[index];
  const lat = show.latitude!;
  const lon = show.longitude!;
  const { x, y } = cities.find(city => city.name === show.city)!;
  const previous = shows[previousIndex ?? index];
  const { x: previousX, y: previousY } = cities.find(city => city.name === previous.city)!;
  const distance = Math.hypot(x - previousX, y - previousY);
  const venueScale = 1.85;
  // Keep local trips at venue scale and gradually widen the view for longer trips.
  const middleScale = venueScale / (1 + Math.max(0, distance - 4) / 150);
  function camera(centerX: number, centerY: number, scale: number) {
    return `translate(${240 - centerX * scale}px, ${130 - centerY * scale}px) scale(${scale})`;
  }
  const cameraStyle = {
    "--start-view": camera(previousX, previousY, venueScale),
    "--middle-view": camera((previousX + x) / 2, (previousY + y) / 2, Math.max(1, middleScale)),
    "--end-view": camera(x, y, venueScale),
    "--travel-time": `${Math.min(1450, 350 + distance * 10)}ms`,
  } as CSSProperties;
  const route = shows.slice(0, index + 1).map(stop =>
    `${(stop.longitude! + 125) * 8},${(50 - stop.latitude!) * 10}`
  ).join(" ");
  function select(next: number) {
    setCityMenu(null);
    if (next === index) return;
    setPreviousIndex(index);
    setIndex(next);
  }

  return (
    <div className="concert-timeline" onKeyDown={event => {
      if ((event.target as HTMLElement).closest("a, input, select, textarea, iframe")) return;
      if (event.key === "ArrowRight") { event.preventDefault(); select(Math.min(index + 1, shows.length - 1)); }
      if (event.key === "ArrowLeft") { event.preventDefault(); select(Math.max(index - 1, 0)); }
    }}>
      <article className="concert-print">
      {show.photo ? <figure className="concert-photo" key={show.id}>
        <img src={show.photo} alt={`My photo from ${show.artist} at ${show.venue}`} />
      </figure> : <div className="concert-stub" aria-hidden="true">
        <span>{show.city}</span>
        <b>{new Date(show.date + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "2-digit" })}</b>
        <span>{show.date.slice(0, 4)}{show.tentative && " · provisional"}</span>
      </div>}
      <div className="concert-caption">
        <div className="concert-heading" aria-live="polite" aria-atomic="true">
          <h2>{show.artist}</h2>
          <p><a href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=16/${lat}/${lon}`} target="_blank" rel="noreferrer">{show.venue}</a> · {show.city} · <time dateTime={show.date}>{formatDate(show.date)}</time>{show.tentative && " · Date to confirm"}</p>
        </div>
        <div className="concert-map">
          <svg viewBox="0 0 480 260" role="group" aria-label={`Concert route to ${show.venue}, ${show.city}`}>
            <g key={show.city} className={distance === 0 ? "venue-camera" : "venue-camera venue-zoom"} style={cameraStyle}>
              <image href="/concerts/us-dots.svg" width="480" height="260" />
              <polyline points={route} fill="none" stroke="#637668" strokeWidth="1.3" strokeLinejoin="round" />
              {cities.map(city => (
                <g key={city.name} role="button" tabIndex={0} aria-label={`Choose a concert in ${city.name}`}
                  aria-expanded={cityMenu === city.name}
                  onClick={() => setCityMenu(cityMenu === city.name ? null : city.name)}
                  onKeyDown={event => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      setCityMenu(cityMenu === city.name ? null : city.name);
                    }
                  }}>
                  <title>{city.name}</title>
                  <circle cx={city.x} cy={city.y} r="9" fill="transparent" />
                  <circle cx={city.x} cy={city.y} r="3.6" fill={city.name === show.city ? "#a33926" : "#536859"} stroke="white" strokeWidth="1" />
                </g>
              ))}
            </g>
          </svg>
        </div>
      </div>
      {cityMenu && <nav className="concert-city-stops" aria-label={`Concerts in ${cityMenu}`}>
        <strong>{cityMenu}</strong>
        {cities.find(city => city.name === cityMenu)!.stops.map(stop =>
          <button key={stop.id} onClick={() => select(shows.indexOf(stop))}>{stop.artist} · {formatDate(stop.date)}</button>
        )}
      </nav>}
      {show.artists.length > 0 && <p className="concert-lineup">Saw {show.artists.join(", ")}.</p>}
      {show.tentative && <p className="concert-date-note">Possible dates: {show.candidateDates.map(formatDate).join(" / ")}. This stop’s position is provisional.</p>}
      <div className="concert-controls">
        <button onClick={() => select(index - 1)} disabled={index === 0} aria-label="Previous concert">←</button>
        <span>{index + 1} of {shows.length}</span>
        <button onClick={() => select(index + 1)} disabled={index === shows.length - 1} aria-label="Next concert">→</button>
      </div>
      </article>
      <nav className="concert-index" aria-label="Choose a concert">
        {shows.map((item, i) => {
          const year = item.date.slice(0, 4);
          const startsYear = year !== shows[i - 1]?.date.slice(0, 4);
          return <div key={item.id}>
            {startsYear && <h3>{year}</h3>}
            <button onClick={() => select(i)} aria-current={i === index ? "step" : undefined}>
              <span>{item.artist}</span>
              <small>{item.venue}</small>
            </button>
          </div>;
        })}
      </nav>
    </div>
  );
}
