"use client";

import Image from "next/image";
import { useId, useState } from "react";

function Logo({ src, width = 72 }: { src: string; width?: number }) {
  return <span className="company-logo"><Image src={src} alt="" width={width} height={44} unoptimized /></span>;
}

export default function ExpandableEntry({
  logo,
  title,
  subtitle,
  award,
  date,
  children,
}: {
  logo?: string;
  title: React.ReactNode;
  subtitle?: string;
  award?: string;
  date?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const buttonId = useId();

  return (
    <div className="entry expandable-entry" data-open={open} data-logo={Boolean(logo)}>
      <button type="button" className="entry-summary" id={buttonId} aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(!open)}>
        {logo && <Logo src={logo} width={logo.includes("ohio-state") ? 40 : logo.includes("nationwide") ? 54 : 72} />}
        <span className="entry-copy">
          <span className="entry-title">{title}</span>
          {subtitle && (
            <span className="entry-subtitle">
              {award && <><strong className="font-semibold text-amber-200">{award}</strong> · </>}
              {subtitle}
            </span>
          )}
        </span>
        {date && <span className="date">{date}</span>}
        <span className="chevron" aria-hidden="true" />
      </button>
      <div className="entry-reveal" id={panelId} aria-labelledby={buttonId} inert={!open}>
        <div className="entry-clip"><div className="entry-details">{children}</div></div>
      </div>
    </div>
  );
}

