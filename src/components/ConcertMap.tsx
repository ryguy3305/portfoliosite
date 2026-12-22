import type { CSSProperties } from "react";
import concerts from "@/data/concerts.json";

export const shows = [...concerts].sort((a, b) => a.date.localeCompare(b.date));
export const cities = Array.from(new Set(shows.map(show => show.city))).map(name => {
  const stops = shows.filter(show => show.city === name);
  const { longitude, latitude } = stops[0];
  return { name, stops, x: (longitude! + 125) * 8, y: (50 - latitude!) * 10 };
});

export function formatDate(date: string) {
  return new Date(`${date}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

type Props = { index: number; previousIndex: number | null };

export default function ConcertMap({ index, previousIndex }: Props) {
  const show = shows[index];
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

  return (
    <div className="concert-map">
      <svg viewBox="0 0 480 260" role="group" aria-label={`Concert route to ${show.venue}, ${show.city}`}>
        <g key={show.city} className={distance === 0 ? "venue-camera" : "venue-camera venue-zoom"} style={cameraStyle}>
          <image href="/concerts/us-dots.svg" width="480" height="260" />
          <polyline points={route} fill="none" stroke="#637668" strokeWidth="1.3" strokeLinejoin="round" />
          {cities.map(city => (
            <g key={city.name}>
              <title>{city.name}</title>
              <circle cx={city.x} cy={city.y} r="3.6" fill={city.name === show.city ? "#a33926" : "#536859"} stroke="white" strokeWidth="1" />
            </g>
          ))}
        </g>
      </svg>
    </div>
  );
}
