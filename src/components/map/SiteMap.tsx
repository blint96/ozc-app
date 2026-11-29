"use client";

import { useRef } from "react";
import { TransformComponent, TransformWrapper, useControls } from "react-zoom-pan-pinch";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { houseState, polygonCentroid, type HouseState } from "@/domain/map";
import { cn } from "@/lib/utils";
import { shortLabel, type MapHouse, type MapImage, type MapPoiView, type Occupancy } from "./types";

const STYLE: Record<HouseState, { fill: string; pattern?: string; label: string }> = {
  free: { fill: "var(--color-house-free)", label: "wolny" },
  under: { fill: "var(--color-house-under)", pattern: "url(#pat-under)", label: "poniżej minimum osób" },
  partial: { fill: "var(--color-house-partial)", pattern: "url(#pat-partial)", label: "częściowo zajęty" },
  full: { fill: "var(--color-house-full)", pattern: "url(#pat-full)", label: "pełny" },
  inactive: { fill: "var(--color-house-inactive)", pattern: "url(#pat-inactive)", label: "niedostępny" },
};

function Controls() {
  const { zoomIn, zoomOut, resetTransform } = useControls();
  const btn =
    "flex h-10 w-10 items-center justify-center rounded-md bg-white shadow border border-zinc-200 hover:bg-zinc-50 cursor-pointer";
  return (
    <div className="absolute right-2 top-2 z-10 flex flex-col gap-1">
      <button type="button" className={btn} onClick={() => zoomIn()} aria-label="Przybliż">
        <Plus className="h-5 w-5" />
      </button>
      <button type="button" className={btn} onClick={() => zoomOut()} aria-label="Oddal">
        <Minus className="h-5 w-5" />
      </button>
      <button type="button" className={btn} onClick={() => resetTransform()} aria-label="Resetuj widok">
        <RotateCcw className="h-4 w-4" />
      </button>
    </div>
  );
}

/**
 * REQ-MAP-020…023: obraz planu + nakładka SVG; kolory + wzory stanów; etykieta „7 · 2/6”;
 * zoom/pan (kółko, pinch, przyciski). Etykiety trzymają stały rozmiar na ekranie przy zoomie
 * (zmienna CSS --label-scale = 1/scale ustawiana bez re-renderu — płynność przy 100 domkach).
 */
export function SiteMap({
  image,
  houses,
  pois,
  occupancy,
  selectedId,
  onSelect,
  className,
}: {
  image: MapImage;
  houses: MapHouse[];
  pois: MapPoiView[];
  occupancy: Occupancy;
  selectedId: string | null;
  onSelect: (id: string) => void;
  className?: string;
}) {
  const { width: W, height: H } = image;
  const fontSize = Math.max(12, Math.round(W / 70));
  const svgRef = useRef<SVGSVGElement>(null);
  const labelStyle = { transform: "scale(var(--label-scale, 1))" } as const;
  return (
    <div
      className={cn("relative overflow-hidden rounded-xl border border-zinc-200 bg-zinc-100", className)}
      style={{ aspectRatio: `${W} / ${H}` }}
      data-testid="site-map"
    >
      <TransformWrapper
        minScale={1}
        maxScale={8}
        wheel={{ step: 0.15 }}
        doubleClick={{ disabled: true }}
        limitToBounds
        centerOnInit
        onTransform={(_, { scale }) => svgRef.current?.style.setProperty("--label-scale", String(1 / scale))}
      >
        <Controls />
        <TransformComponent wrapperStyle={{ width: "100%", height: "100%" }} contentStyle={{ width: "100%" }}>
          <svg
            ref={svgRef}
            viewBox={`0 0 ${W} ${H}`}
            className="block h-auto w-full select-none"
            role="img"
            aria-label="Mapa ośrodka z domkami"
            style={{ touchAction: "none" }}
          >
            <defs>
              <pattern
                id="pat-partial"
                width="16"
                height="16"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(45)"
              >
                <rect width="16" height="16" fill="var(--color-house-partial)" />
                <rect width="5" height="16" fill="#fff" opacity=".45" />
              </pattern>
              <pattern id="pat-under" width="14" height="14" patternUnits="userSpaceOnUse">
                <rect width="14" height="14" fill="var(--color-house-under)" />
                <circle cx="7" cy="7" r="2.5" fill="#fff" opacity=".6" />
              </pattern>
              <pattern id="pat-full" width="14" height="14" patternUnits="userSpaceOnUse">
                <rect width="14" height="14" fill="var(--color-house-full)" />
                <path d="M0 0L14 14M14 0L0 14" stroke="#fff" strokeWidth="2" opacity=".5" />
              </pattern>
              <pattern
                id="pat-inactive"
                width="12"
                height="12"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(-45)"
              >
                <rect width="12" height="12" fill="var(--color-house-inactive)" />
                <rect width="3" height="12" fill="#000" opacity=".35" />
              </pattern>
            </defs>
            <image href={image.url} x={0} y={0} width={W} height={H} preserveAspectRatio="none" />
            {pois.map((p) => {
              const [cx, cy] = polygonCentroid(p.shape);
              return (
                <g key={p.id} pointerEvents="none">
                  <polygon
                    points={p.shape.map(([x, y]) => `${x * W},${y * H}`).join(" ")}
                    fill="#fff"
                    fillOpacity={0.25}
                    stroke="#52525b"
                    strokeDasharray="8 6"
                    strokeWidth={2}
                  />
                  <g transform={`translate(${cx * W} ${cy * H})`}>
                    <text
                      style={labelStyle}
                      fontSize={fontSize}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fill="#27272a"
                      fontWeight={600}
                    >
                      {p.icon ? `${p.icon} ` : ""}
                      {p.label}
                    </text>
                  </g>
                </g>
              );
            })}
            {houses.map((h) => {
              const o = occupancy[h.id] ?? {
                taken: 0,
                capacity: h.capacity,
                minOccupancy: h.minOccupancy,
                active: h.active,
              };
              const st = houseState(o);
              const s = STYLE[st];
              const [cx, cy] = polygonCentroid(h.shape);
              const free = Math.max(0, o.capacity - o.taken);
              const selected = selectedId === h.id;
              const label = `${st === "under" ? "! " : ""}${shortLabel(h.name)} · ${free}/${o.capacity}`;
              const lw = label.length * fontSize * 0.62 + fontSize * (o.mine ? 1.6 : 0.8);
              return (
                <g
                  key={h.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`${h.name}: ${s.label}${st === "under" ? ` (${o.taken} z min. ${o.minOccupancy})` : ""}, wolne ${free} z ${o.capacity}${o.mine ? ", Twój domek" : ""}`}
                  data-testid={`house-${h.name}`}
                  data-state={st}
                  data-mine={o.mine ? "true" : undefined}
                  className="cursor-pointer outline-none"
                  onClick={() => onSelect(h.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onSelect(h.id);
                    }
                  }}
                >
                  <polygon
                    points={h.shape.map(([x, y]) => `${x * W},${y * H}`).join(" ")}
                    fill={s.pattern ?? s.fill}
                    fillOpacity={st === "free" ? 0.55 : 0.7}
                    stroke={o.mine ? "#1d4ed8" : selected ? "#18181b" : "#18181b"}
                    strokeWidth={o.mine ? 7 : selected ? 5 : 2}
                    strokeDasharray={st === "inactive" ? "10 6" : undefined}
                  />
                  <g transform={`translate(${cx * W} ${cy * H})`} pointerEvents="none">
                    <g style={labelStyle}>
                      <rect
                        x={-lw / 2}
                        y={-fontSize * 0.85}
                        width={lw}
                        height={fontSize * 1.7}
                        rx={fontSize * 0.4}
                        fill="#fff"
                        fillOpacity={0.92}
                        stroke={o.mine ? "#1d4ed8" : "none"}
                        strokeWidth={2}
                      />
                      <text
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize={fontSize}
                        fontWeight={700}
                        fill="#18181b"
                      >
                        {o.mine ? "★ " : ""}
                        {label}
                      </text>
                    </g>
                  </g>
                </g>
              );
            })}
          </svg>
        </TransformComponent>
      </TransformWrapper>
    </div>
  );
}

export function MapLegend() {
  const item = (cls: string, label: string, style?: React.CSSProperties) => (
    <span className="flex items-center gap-1.5">
      <span className={cn("inline-block h-3.5 w-5 rounded-sm border border-zinc-700", cls)} style={style} />
      {label}
    </span>
  );
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-700" aria-label="Legenda">
      {item("bg-house-free/60", "wolny")}
      {item("", "poniżej minimum osób", {
        background: "radial-gradient(circle, #fff9 2px, transparent 2.5px) 0 0 / 7px 7px, var(--color-house-under)",
      })}
      {item("", "częściowo zajęty", {
        background: "repeating-linear-gradient(45deg, var(--color-house-partial) 0 6px, #fde68a 6px 9px)",
      })}
      {item("", "pełny", {
        background: "repeating-linear-gradient(45deg, var(--color-house-full) 0 4px, #fca5a5 4px 6px)",
      })}
      {item("", "niedostępny", {
        background: "repeating-linear-gradient(-45deg, var(--color-house-inactive) 0 5px, #3f3f46 5px 7px)",
      })}
      <span className="flex items-center gap-1.5">
        <span className="inline-block h-3.5 w-5 rounded-sm border-[3px] border-blue-700" />★ mój domek
      </span>
    </div>
  );
}
