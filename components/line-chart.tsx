"use client";

import { useId, useState } from "react";

/**
 * One series over time, drawn in SVG: 2px line, a 10% wash under it, ringed
 * dots, hairline grid on clean ticks, the latest value labelled at its end.
 * Touch or hover anywhere on the plot to read the nearest session. Single
 * series, so no legend: the title above names it.
 */
export function LineChart({
  points,
  format,
  tick = compact,
  label,
}: {
  points: { at: number; value: number }[];
  format: (value: number) => string;
  /** Axis labels; defaults to plain numbers (1,200 / 15K). */
  tick?: (value: number) => string;
  /** What the line measures, for screen readers. */
  label: string;
}) {
  const [active, setActive] = useState<number | null>(null);
  const clip = useId();
  if (points.length < 2) return null;

  const W = 340;
  const H = 180;
  const pad = { top: 16, right: 16, bottom: 24, left: 40 };
  const ticks = niceTicks(Math.min(...points.map((p) => p.value)), Math.max(...points.map((p) => p.value)));
  const [lo, hi] = [ticks[0], ticks[ticks.length - 1]];
  const t0 = points[0].at;
  const t1 = points[points.length - 1].at;
  const x = (at: number) => pad.left + ((at - t0) / (t1 - t0 || 1)) * (W - pad.left - pad.right);
  const y = (v: number) => pad.top + (1 - (v - lo) / (hi - lo || 1)) * (H - pad.top - pad.bottom);

  const path = points.map((p, i) => `${i ? "L" : "M"}${x(p.at).toFixed(1)},${y(p.value).toFixed(1)}`).join("");
  const area = `${path}L${x(t1)},${y(lo)}L${x(t0)},${y(lo)}Z`;
  const last = points[points.length - 1];
  const shown = active === null ? null : points[active];

  const pick = (clientX: number, box: DOMRect) => {
    const px = ((clientX - box.left) / box.width) * W;
    let best = 0;
    points.forEach((p, i) => {
      if (Math.abs(x(p.at) - px) < Math.abs(x(points[best].at) - px)) best = i;
    });
    setActive(best);
  };

  const date = (at: number) => new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric" });

  return (
    <figure className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full touch-none select-none"
        role="img"
        aria-label={`${label}: from ${format(points[0].value)} on ${date(t0)} to ${format(last.value)} on ${date(t1)}`}
        onPointerDown={(e) => pick(e.clientX, e.currentTarget.getBoundingClientRect())}
        onPointerMove={(e) => (e.pointerType === "mouse" || e.buttons) && pick(e.clientX, e.currentTarget.getBoundingClientRect())}
        onPointerLeave={() => setActive(null)}
      >
        <defs>
          <clipPath id={clip}>
            <rect x={pad.left} y={0} width={W - pad.left - pad.right + 8} height={H} />
          </clipPath>
        </defs>

        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.left} x2={W - pad.right} y1={y(t)} y2={y(t)} className="stroke-rule" strokeWidth={1} />
            <text x={pad.left - 6} y={y(t)} dy="0.32em" textAnchor="end" className="fill-muted text-[10px] font-bold">
              {tick(t)}
            </text>
          </g>
        ))}
        <text x={pad.left} y={H - 6} className="fill-muted text-[10px] font-bold">
          {date(t0)}
        </text>
        <text x={W - pad.right} y={H - 6} textAnchor="end" className="fill-muted text-[10px] font-bold">
          {date(t1)}
        </text>

        <g clipPath={`url(#${clip})`}>
          <path d={area} className="fill-pink opacity-10" />
          <path d={path} fill="none" className="stroke-pink" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        </g>

        {shown && (
          <line x1={x(shown.at)} x2={x(shown.at)} y1={pad.top} y2={H - pad.bottom} className="stroke-muted" strokeWidth={1} />
        )}
        {points.map((p, i) => (
          <circle
            key={p.at}
            cx={x(p.at)}
            cy={y(p.value)}
            r={active === i ? 6 : 4}
            className="fill-pink stroke-ground"
            strokeWidth={2}
          />
        ))}
        {active === null && (
          <text x={x(last.at) - 8} y={y(last.value) - 10} textAnchor="end" className="fill-ink text-[12px] font-black">
            {format(last.value)}
          </text>
        )}
      </svg>

      {shown && (
        <div
          className="pointer-events-none absolute top-0 rounded-xl bg-ink px-3 py-1.5 text-sm text-white shadow-card"
          style={{ left: `clamp(0px, calc(${(x(shown.at) / W) * 100}% - 3.5rem), calc(100% - 7rem))` }}
        >
          <b className="font-black">{format(shown.value)}</b>
          <span className="block text-xs opacity-80">{date(shown.at)}</span>
        </div>
      )}
    </figure>
  );
}

/** 3–5 round ticks that cover [min, max] with a little headroom. */
function niceTicks(min: number, max: number) {
  if (min === max) {
    min = min * 0.9;
    max = max * 1.1 || 1;
  }
  const span = max - min;
  const raw = span / 3;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => span / s <= 4) ?? 10 * mag;
  const start = Math.floor(min / step) * step;
  const ticks = [];
  for (let t = start; t < max + step; t += step) ticks.push(Math.round(t * 100) / 100);
  return ticks;
}

function compact(n: number) {
  return n >= 10000 ? `${Math.round(n / 1000)}K` : n.toLocaleString("en-US");
}
