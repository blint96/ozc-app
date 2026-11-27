"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { createStore, useStore, type StoreApi } from "zustand";
import { useRouter } from "next/navigation";
import { MousePointer2, Square, Pentagon, Trash2, Save, ZoomIn, ZoomOut, MapPin, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { Checkbox, Field, Input, Textarea } from "@/components/ui/input";
import { polygonCentroid } from "@/domain/map";
import { cn } from "@/lib/utils";
import { shortLabel, type Pt } from "./types";
import type { ActionResult } from "@/server/action";
import { HousePhotos } from "./HousePhotos";
import { houseState } from "@/domain/map";
import { parseHouseCsv, type HouseCsvRow } from "@/lib/house-csv";

// ---------------- stan edytora (Zustand) ----------------

export interface EditorShape {
  key: string;
  kind: "house" | "poi";
  id?: string;
  name: string; // nazwa domku albo etykieta POI
  capacity: number;
  minOccupancy: string; // REQ-MAP-010: "" = brak minimum
  priceZl: string; // UI w złotych, zapis w groszach
  description: string;
  active: boolean;
  icon: string;
  points: Pt[];
  taken: number;
}

type Mode = "select" | "rect" | "poly" | "poi";

interface EditorState {
  shapes: EditorShape[];
  selected: string | null;
  mode: Mode;
  draft: Pt[];
  dirty: boolean;
  history: EditorShape[][];
  setMode: (m: Mode) => void;
  select: (k: string | null) => void;
  setDraft: (d: Pt[]) => void;
  add: (s: EditorShape) => void;
  update: (k: string, patch: Partial<EditorShape>, record?: boolean) => void;
  remove: (k: string) => void;
  snapshot: () => void;
  undo: () => void;
  reset: (shapes: EditorShape[]) => void;
}

let seq = 0;
export const newKey = () => `n${Date.now().toString(36)}${seq++}`;

function makeStore(initial: EditorShape[]) {
  return createStore<EditorState>((set, get) => ({
    shapes: initial,
    selected: null,
    mode: "select",
    draft: [],
    dirty: false,
    history: [],
    setMode: (mode) => set({ mode, draft: [], selected: mode === "select" ? get().selected : null }),
    select: (selected) => set({ selected }),
    setDraft: (draft) => set({ draft }),
    snapshot: () => set({ history: [...get().history.slice(-49), get().shapes] }),
    add: (s) => set({ history: [...get().history.slice(-49), get().shapes], shapes: [...get().shapes, s], selected: s.key, dirty: true }),
    update: (k, patch, record = false) =>
      set({
        ...(record ? { history: [...get().history.slice(-49), get().shapes] } : {}),
        shapes: get().shapes.map((s) => (s.key === k ? { ...s, ...patch } : s)),
        dirty: true,
      }),
    remove: (k) =>
      set({
        history: [...get().history.slice(-49), get().shapes],
        shapes: get().shapes.filter((s) => s.key !== k),
        selected: null,
        dirty: true,
      }),
    undo: () => {
      const h = get().history;
      if (!h.length) return;
      set({ shapes: h[h.length - 1], history: h.slice(0, -1), dirty: true });
    },
    reset: (shapes) => set({ shapes, selected: null, draft: [], dirty: false, history: [], mode: "select" }),
  }));
}

// ---------------- pomocnicze ----------------

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const r5 = (v: number) => Math.round(v * 100000) / 100000;

function nextHouseName(shapes: EditorShape[]) {
  const nums = shapes.filter((s) => s.kind === "house").map((s) => Number(s.name.match(/\d+/)?.[0] ?? 0));
  return `Domek ${Math.max(0, ...nums) + 1}`;
}

export function toPayload(shapes: EditorShape[]) {
  return {
    houses: shapes
      .filter((s) => s.kind === "house")
      .map((s, i) => ({
        id: s.id,
        name: s.name,
        capacity: s.capacity,
        minOccupancy: s.minOccupancy.trim() === "" ? null : Number(s.minOccupancy),
        pricePerSlot: s.priceZl.trim() === "" ? null : Math.round(Number(s.priceZl.replace(",", ".")) * 100),
        description: s.description || null,
        active: s.active,
        shape: s.points.map(([x, y]) => [r5(x), r5(y)]),
        sortOrder: i,
      })),
    pois: shapes
      .filter((s) => s.kind === "poi")
      .map((s) => ({ id: s.id, label: s.name, icon: s.icon || null, shape: s.points.map(([x, y]) => [r5(x), r5(y)]) })),
  };
}

// ---------------- komponent ----------------

/** REQ-MAP-002, REQ-MAP-003, REQ-MAP-004, REQ-MAP-007 (tabela), REQ-MAP-008 (POI). */
export function MapEditor({
  eventId,
  image,
  initial,
  save,
  housePhotos,
}: {
  eventId: string;
  image: { url: string; width: number; height: number };
  initial: EditorShape[];
  save: (eventId: string, payload: unknown) => Promise<ActionResult>;
  housePhotos: Record<string, { id: string; url: string }[]>;
}) {
  const [store] = useState<StoreApi<EditorState>>(() => makeStore(initial));
  const st = useStore(store);
  const router = useRouter();
  const [zoom, setZoom] = useState(1);
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<
    | { type: "rect"; start: Pt }
    | { type: "move"; key: string; start: Pt; orig: Pt[] }
    | { type: "vertex"; key: string; index: number }
    | null
  >(null);
  const suppressClick = useRef(false); // po przeciągnięciu nie traktuj „click” jako kliknięcia w tło
  const [rectPreview, setRectPreview] = useState<[Pt, Pt] | null>(null);
  const [hover, setHover] = useState<Pt | null>(null);
  const W = image.width;
  const H = image.height;

  // świeże dane z serwera po zapisie
  const initialSig = useMemo(() => JSON.stringify(initial.map((s) => [s.id, s.name, s.points, s.taken])), [initial]);
  useEffect(() => {
    store.getState().reset(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSig]);

  // ostrzeżenie przy wyjściu z niezapisanymi zmianami
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => {
      if (store.getState().dirty) e.preventDefault();
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [store]);

  const toNorm = (e: { clientX: number; clientY: number }): Pt => {
    const svg = svgRef.current!;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const p = pt.matrixTransform(svg.getScreenCTM()!.inverse());
    return [clamp01(p.x / W), clamp01(p.y / H)];
  };

  const finishPolygon = () => {
    const pts = store.getState().draft;
    if (pts.length < 3) return;
    const s = store.getState();
    const kind = s.mode === "poi" ? "poi" : "house";
    s.add(blankShape(kind, pts, s.shapes));
    s.setDraft([]);
    s.setMode("select");
    store.setState({ selected: store.getState().shapes.at(-1)!.key });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      const s = store.getState();
      if (e.key === "Escape") {
        s.setDraft([]);
        s.setMode("select");
      } else if (e.key === "Enter") finishPolygon();
      else if ((e.key === "Delete" || e.key === "Backspace") && s.selected) {
        e.preventDefault();
        tryRemove(s.selected);
      } else if ((e.ctrlKey || e.metaKey) && e.key === "z") {
        e.preventDefault();
        s.undo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function blankShape(kind: "house" | "poi", points: Pt[], shapes: EditorShape[]): EditorShape {
    return {
      key: newKey(),
      kind,
      name: kind === "house" ? nextHouseName(shapes) : "Nowy punkt",
      capacity: 4,
      minOccupancy: "",
      priceZl: "",
      description: "",
      active: true,
      icon: kind === "poi" ? "📍" : "",
      points,
      taken: 0,
    };
  }

  function tryRemove(key: string) {
    const s = store.getState().shapes.find((x) => x.key === key);
    if (!s) return;
    if (s.taken > 0) {
      setResult({ ok: false, error: `Domek ${s.name} ma aktywne rezerwacje (${s.taken}) — najpierw je anuluj lub przenieś.` });
      return;
    }
    store.getState().remove(key);
  }

  const onPointerDown = (e: React.PointerEvent) => {
    suppressClick.current = false;
    if (e.button !== 0) return;
    const p = toNorm(e);
    if (st.mode === "rect") {
      drag.current = { type: "rect", start: p };
      setRectPreview([p, p]);
      (e.target as Element).setPointerCapture?.(e.pointerId);
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const p = toNorm(e);
    setHover(p);
    const d = drag.current;
    if (!d) return;
    if (d.type === "rect") setRectPreview([d.start, p]);
    else if (d.type === "move") {
      const dx = p[0] - d.start[0];
      const dy = p[1] - d.start[1];
      store.getState().update(d.key, { points: d.orig.map(([x, y]) => [clamp01(x + dx), clamp01(y + dy)] as Pt) });
    } else if (d.type === "vertex") {
      const s = store.getState().shapes.find((x) => x.key === d.key);
      if (!s) return;
      const pts = s.points.slice();
      pts[d.index] = p;
      store.getState().update(d.key, { points: pts });
    }
  };

  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (d) suppressClick.current = true;
    if (d?.type === "rect") {
      const p = toNorm(e);
      setRectPreview(null);
      const [x0, y0] = d.start;
      const [x1, y1] = p;
      if (Math.abs(x1 - x0) * W < 8 || Math.abs(y1 - y0) * H < 8) return;
      const pts: Pt[] = [
        [Math.min(x0, x1), Math.min(y0, y1)],
        [Math.max(x0, x1), Math.min(y0, y1)],
        [Math.max(x0, x1), Math.max(y0, y1)],
        [Math.min(x0, x1), Math.max(y0, y1)],
      ];
      const s = store.getState();
      s.add(blankShape("house", pts, s.shapes));
      s.setMode("select");
      store.setState({ selected: store.getState().shapes.at(-1)!.key });
    }
  };

  const onCanvasClick = (e: React.MouseEvent) => {
    if (suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    if (st.mode === "poly" || st.mode === "poi") {
      const p = toNorm(e);
      const first = st.draft[0];
      if (first && st.draft.length >= 3 && Math.hypot((p[0] - first[0]) * W, (p[1] - first[1]) * H) < 14 / zoom + 6) {
        finishPolygon();
        return;
      }
      st.setDraft([...st.draft, p]);
    } else if (st.mode === "select" && e.target === e.currentTarget) {
      st.select(null);
    }
  };

  const selected = st.shapes.find((s) => s.key === st.selected) ?? null;
  const houses = st.shapes.filter((s) => s.kind === "house");
  const handleR = Math.max(6, W / 180) / zoom;

  const doSave = () => {
    setResult(null);
    const payload = toPayload(store.getState().shapes);
    startTransition(async () => {
      const r = await save(eventId, payload);
      setResult(r);
      if (r.ok) {
        store.setState({ dirty: false });
        router.refresh();
      }
    });
  };

  const tool = (m: Mode, icon: React.ReactNode, label: string) => (
    <Button
      variant={st.mode === m ? "default" : "outline"}
      size="sm"
      onClick={() => st.setMode(m)}
      title={label}
      data-testid={`tool-${m}`}
    >
      {icon}
      <span className="hidden md:inline">{label}</span>
    </Button>
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-zinc-200 bg-white p-2">
        {tool("select", <MousePointer2 className="h-4 w-4" />, "Zaznacz / przesuń")}
        {tool("rect", <Square className="h-4 w-4" />, "Prostokąt")}
        {tool("poly", <Pentagon className="h-4 w-4" />, "Wielokąt")}
        {tool("poi", <MapPin className="h-4 w-4" />, "Punkt (POI)")}
        <span className="mx-1 h-6 w-px bg-zinc-200" />
        <Button variant="outline" size="sm" onClick={() => st.undo()} disabled={!st.history.length} title="Cofnij (Ctrl+Z)">
          <Undo2 className="h-4 w-4" />
        </Button>
        <Button variant="outline" size="sm" onClick={() => setZoom((z) => Math.max(1, z / 1.5))} title="Oddal">
          <ZoomOut className="h-4 w-4" />
        </Button>
        <span className="w-12 text-center text-xs tabular-nums">{Math.round(zoom * 100)}%</span>
        <Button variant="outline" size="sm" onClick={() => setZoom((z) => Math.min(6, z * 1.5))} title="Przybliż">
          <ZoomIn className="h-4 w-4" />
        </Button>
        <div className="ml-auto flex items-center gap-2">
          {st.dirty && <span className="text-xs text-amber-700">Niezapisane zmiany</span>}
          <Button onClick={doSave} disabled={pending} data-testid="save-map">
            <Save className="h-4 w-4" /> {pending ? "Zapisywanie…" : "Zapisz"}
          </Button>
        </div>
      </div>
      {(st.mode === "poly" || st.mode === "poi") && (
        <Alert variant="info">
          Klikaj kolejne wierzchołki. Zamknij kształt klikając pierwszy punkt lub Enter ({st.draft.length} pkt). Esc — anuluj.
          {st.draft.length >= 3 && (
            <Button size="sm" className="ml-3" onClick={finishPolygon} data-testid="finish-polygon">
              Zakończ kształt
            </Button>
          )}
        </Alert>
      )}
      {st.mode === "rect" && <Alert variant="info">Przeciągnij na mapie, aby narysować prostokątny domek.</Alert>}
      {result && (
        <Alert variant={result.ok ? "success" : "error"} data-testid={result.ok ? "map-saved" : "map-error"}>
          {result.ok ? result.message : result.error}
        </Alert>
      )}
      <div className="grid gap-4 xl:grid-cols-[1fr_22rem]">
        <div className="max-h-[75vh] overflow-auto rounded-lg border border-zinc-200 bg-zinc-100">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${W} ${H}`}
            style={{ width: `${zoom * 100}%`, touchAction: "none" }}
            className={cn("block select-none", st.mode !== "select" && "cursor-crosshair")}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerLeave={() => setHover(null)}
            data-testid="map-editor-canvas"
          >
            <image href={image.url} x={0} y={0} width={W} height={H} preserveAspectRatio="none" onClick={onCanvasClick} />
            {st.shapes.map((s) => {
              const isSel = s.key === st.selected;
              const [cx, cy] = polygonCentroid(s.points);
              const fs = Math.max(12, W / 75) / Math.sqrt(zoom);
              return (
                <g key={s.key} data-testid={`editor-shape-${s.name}`}>
                  <polygon
                    points={s.points.map(([x, y]) => `${x * W},${y * H}`).join(" ")}
                    fill={s.kind === "poi" ? "#a1a1aa" : s.active ? "#16a34a" : "#71717a"}
                    fillOpacity={isSel ? 0.55 : 0.35}
                    stroke={isSel ? "#c2410c" : "#18181b"}
                    strokeWidth={(isSel ? 4 : 2) / zoom}
                    strokeDasharray={s.kind === "poi" ? `${8 / zoom} ${6 / zoom}` : undefined}
                    className={st.mode === "select" ? "cursor-move" : ""}
                    onClick={(e) => {
                      if (st.mode === "poly" || st.mode === "poi") onCanvasClick(e);
                    }}
                    onPointerDown={(e) => {
                      if (st.mode !== "select" || e.button !== 0) return;
                      e.stopPropagation();
                      st.select(s.key);
                      st.snapshot();
                      drag.current = { type: "move", key: s.key, start: toNorm(e), orig: s.points };
                      (e.target as Element).setPointerCapture?.(e.pointerId);
                    }}
                  />
                  <text x={cx * W} y={cy * H} fontSize={fs} textAnchor="middle" dominantBaseline="central" pointerEvents="none" fontWeight={700} fill="#fff" stroke="#000" strokeWidth={fs / 8} paintOrder="stroke">
                    {s.kind === "poi" ? `${s.icon} ${s.name}` : `${shortLabel(s.name)} · ${s.capacity}`}
                  </text>
                  {isSel && st.mode === "select" && (
                    <>
                      {s.points.map(([x, y], i) => {
                        const [nx, ny] = s.points[(i + 1) % s.points.length];
                        return (
                          <rect
                            key={`m${i}`}
                            x={((x + nx) / 2) * W - handleR * 0.7}
                            y={((y + ny) / 2) * H - handleR * 0.7}
                            width={handleR * 1.4}
                            height={handleR * 1.4}
                            fill="#fff"
                            stroke="#c2410c"
                            strokeWidth={1.5 / zoom}
                            className="cursor-copy"
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              const pts = s.points.slice();
                              pts.splice(i + 1, 0, [(x + nx) / 2, (y + ny) / 2]);
                              st.update(s.key, { points: pts }, true);
                              drag.current = { type: "vertex", key: s.key, index: i + 1 };
                              (e.target as Element).setPointerCapture?.(e.pointerId);
                            }}
                          >
                            <title>Dodaj wierzchołek</title>
                          </rect>
                        );
                      })}
                      {s.points.map(([x, y], i) => (
                        <circle
                          key={`v${i}`}
                          cx={x * W}
                          cy={y * H}
                          r={handleR}
                          fill="#c2410c"
                          stroke="#fff"
                          strokeWidth={2 / zoom}
                          className="cursor-grab"
                          data-testid={`vertex-${i}`}
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            if (e.altKey && s.points.length > 3) {
                              st.update(s.key, { points: s.points.filter((_, j) => j !== i) }, true);
                              return;
                            }
                            st.snapshot();
                            drag.current = { type: "vertex", key: s.key, index: i };
                            (e.target as Element).setPointerCapture?.(e.pointerId);
                          }}
                        >
                          <title>Przeciągnij; Alt+klik — usuń wierzchołek</title>
                        </circle>
                      ))}
                    </>
                  )}
                </g>
              );
            })}
            {rectPreview && (
              <rect
                x={Math.min(rectPreview[0][0], rectPreview[1][0]) * W}
                y={Math.min(rectPreview[0][1], rectPreview[1][1]) * H}
                width={Math.abs(rectPreview[1][0] - rectPreview[0][0]) * W}
                height={Math.abs(rectPreview[1][1] - rectPreview[0][1]) * H}
                fill="#c2410c"
                fillOpacity={0.3}
                stroke="#c2410c"
                strokeWidth={2 / zoom}
                pointerEvents="none"
              />
            )}
            {st.draft.length > 0 && (
              <g pointerEvents="none">
                <polyline
                  points={[...st.draft, ...(hover ? [hover] : [])].map(([x, y]) => `${x * W},${y * H}`).join(" ")}
                  fill="#c2410c"
                  fillOpacity={0.15}
                  stroke="#c2410c"
                  strokeWidth={2 / zoom}
                />
                {st.draft.map(([x, y], i) => (
                  <circle key={i} cx={x * W} cy={y * H} r={handleR * (i === 0 ? 1.4 : 1)} fill={i === 0 ? "#fff" : "#c2410c"} stroke="#c2410c" strokeWidth={2 / zoom} />
                ))}
              </g>
            )}
          </svg>
        </div>
        <div className="space-y-3">
          {selected ? (
            <ShapeForm
              key={selected.key}
              shape={selected}
              onChange={(patch) => st.update(selected.key, patch)}
              onDelete={() => tryRemove(selected.key)}
              photos={selected.kind === "house" && selected.id ? <HousePhotos houseId={selected.id} photos={housePhotos[selected.id] ?? []} /> : null}
              unsaved={!selected.id}
            />
          ) : (
            <p className="rounded-lg border border-dashed border-zinc-300 p-4 text-sm text-zinc-500">
              Wybierz kształt na mapie albo narysuj nowy domek narzędziem „Prostokąt” lub „Wielokąt”.
            </p>
          )}
        </div>
      </div>
      <HouseTable
        houses={houses}
        selected={st.selected}
        onSelect={(k) => st.select(k)}
        onChange={(k, patch) => st.update(k, patch)}
      />
      {houses.length > 0 && (
        <CsvImport
          onApply={(rows) => {
            st.snapshot();
            const byName = new Map(houses.map((h) => [h.name.trim().toLowerCase(), h]));
            const missing: string[] = [];
            for (const r of rows) {
              const h = byName.get(r.name.toLowerCase());
              if (!h) {
                missing.push(r.name);
                continue;
              }
              st.update(h.key, {
                ...(r.capacity !== undefined ? { capacity: r.capacity } : {}),
                ...(r.minOccupancy !== undefined ? { minOccupancy: r.minOccupancy === null ? "" : String(r.minOccupancy) } : {}),
                ...(r.priceZl !== undefined ? { priceZl: r.priceZl } : {}),
                ...(r.active !== undefined ? { active: r.active } : {}),
              });
            }
            return missing;
          }}
        />
      )}
    </div>
  );
}

function ShapeForm({
  shape,
  onChange,
  onDelete,
  photos,
  unsaved,
}: {
  shape: EditorShape;
  onChange: (p: Partial<EditorShape>) => void;
  onDelete: () => void;
  photos: React.ReactNode;
  unsaved: boolean;
}) {
  const isHouse = shape.kind === "house";
  const capErr = isHouse && shape.capacity < shape.taken ? `Zajęte ${shape.taken} miejsca — nie można zmniejszyć poniżej.` : undefined;
  const minErr = isHouse ? minOccupancyError(shape) : undefined;
  return (
    <div className="space-y-3 rounded-lg border border-zinc-200 bg-white p-4" data-testid="shape-form">
      <h3 className="font-semibold">{isHouse ? "Domek" : "Punkt na mapie (POI)"}</h3>
      <Field label={isHouse ? "Nazwa / numer" : "Etykieta"} name="shape-name">
        <Input id="shape-name" value={shape.name} onChange={(e) => onChange({ name: e.target.value })} />
      </Field>
      {isHouse ? (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Liczba slotów" name="shape-capacity" error={capErr} hint={shape.taken ? `zajęte: ${shape.taken}` : undefined}>
              <Input
                id="shape-capacity"
                type="number"
                min={Math.max(1, shape.taken)}
                value={shape.capacity}
                onChange={(e) => onChange({ capacity: Math.max(1, Number(e.target.value) || 1) })}
              />
            </Field>
            <Field label="Min. liczba osób" name="shape-min" error={minErr} hint={minErr ? undefined : "puste = brak minimum"}>
              <Input
                id="shape-min"
                type="number"
                min={1}
                max={shape.capacity}
                value={shape.minOccupancy}
                onChange={(e) => onChange({ minOccupancy: e.target.value })}
              />
            </Field>
            <Field label="Cena / os. (zł)" name="shape-price">
              <Input id="shape-price" inputMode="decimal" value={shape.priceZl} onChange={(e) => onChange({ priceZl: e.target.value })} />
            </Field>
          </div>
          <Field label="Opis" name="shape-desc">
            <Textarea id="shape-desc" rows={3} value={shape.description} onChange={(e) => onChange({ description: e.target.value })} />
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={shape.active} onChange={(e) => onChange({ active: e.target.checked })} />
            Aktywny (dostępny do rezerwacji)
          </label>
        </>
      ) : (
        <Field label="Ikona (emoji)" name="shape-icon">
          <Input id="shape-icon" value={shape.icon} maxLength={8} onChange={(e) => onChange({ icon: e.target.value })} />
        </Field>
      )}
      <Button variant="destructive" size="sm" onClick={onDelete} data-testid="delete-shape">
        <Trash2 className="h-4 w-4" /> Usuń kształt
      </Button>
      {isHouse && (
        <div className="border-t border-zinc-100 pt-3">
          <h4 className="mb-2 text-sm font-semibold">Zdjęcia domku (0–5)</h4>
          {unsaved ? <p className="text-xs text-zinc-500">Zapisz mapę, aby dodać zdjęcia do nowego domku.</p> : photos}
        </div>
      )}
    </div>
  );
}

/** REQ-MAP-010: walidacja pola „min. liczba osób” (puste = brak minimum). */
function minOccupancyError(s: Pick<EditorShape, "minOccupancy" | "capacity">): string | undefined {
  if (s.minOccupancy.trim() === "") return undefined;
  const n = Number(s.minOccupancy);
  if (!Number.isInteger(n) || n < 1) return "Podaj liczbę ≥ 1 albo zostaw puste.";
  if (n > s.capacity) return "Nie może przekraczać liczby slotów.";
  return undefined;
}

/** REQ-MAP-027: zajęte 1…min−1 miejsc w aktywnym domku. */
function isUnderMin(s: EditorShape): boolean {
  const min = s.minOccupancy.trim() === "" ? null : Number(s.minOccupancy);
  return houseState({ taken: s.taken, capacity: s.capacity, active: s.active, minOccupancy: min }) === "under";
}

/** REQ-MAP-007: tabela domków z edycją masową pojemności, cen i aktywności. */
function HouseTable({
  houses,
  selected,
  onSelect,
  onChange,
}: {
  houses: EditorShape[];
  selected: string | null;
  onSelect: (k: string) => void;
  onChange: (k: string, p: Partial<EditorShape>) => void;
}) {
  if (!houses.length) return null;
  const totals = houses.reduce((a, h) => ({ cap: a.cap + (h.active ? h.capacity : 0), taken: a.taken + h.taken }), { cap: 0, taken: 0 });
  return (
    <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-white">
      <table className="w-full text-sm" data-testid="house-table">
        <thead className="bg-zinc-50 text-left text-zinc-600">
          <tr>
            <th className="p-2">Nazwa</th>
            <th className="p-2">Sloty</th>
            <th className="p-2">Min. osób</th>
            <th className="p-2">Zajęte</th>
            <th className="p-2">Cena / os. (zł)</th>
            <th className="p-2">Aktywny</th>
          </tr>
        </thead>
        <tbody>
          {houses.map((h) => {
            const under = isUnderMin(h);
            return (
            <tr
              key={h.key}
              className={cn("border-t border-zinc-100", under && "bg-orange-50", h.key === selected && "bg-primary/5")}
              onClick={() => onSelect(h.key)}
              data-under-min={under ? "true" : undefined}
            >
              <td className="p-2">
                <Input className="h-8" value={h.name} onChange={(e) => onChange(h.key, { name: e.target.value })} aria-label="Nazwa" />
              </td>
              <td className="p-2">
                <Input
                  className={cn("h-8 w-20", h.capacity < h.taken && "border-red-500")}
                  type="number"
                  min={1}
                  value={h.capacity}
                  onChange={(e) => onChange(h.key, { capacity: Math.max(1, Number(e.target.value) || 1) })}
                  aria-label="Sloty"
                />
              </td>
              <td className="p-2">
                <Input
                  className={cn("h-8 w-20", minOccupancyError(h) && "border-red-500")}
                  type="number"
                  min={1}
                  value={h.minOccupancy}
                  onChange={(e) => onChange(h.key, { minOccupancy: e.target.value })}
                  aria-label="Min. osób"
                />
              </td>
              <td className={cn("p-2 tabular-nums", under && "font-semibold text-orange-700")} title={under ? "Poniżej minimalnej liczby osób" : undefined}>
                {under && "! "}
                {h.taken}
              </td>
              <td className="p-2">
                <Input className="h-8 w-24" inputMode="decimal" value={h.priceZl} onChange={(e) => onChange(h.key, { priceZl: e.target.value })} aria-label="Cena" />
              </td>
              <td className="p-2">
                <Checkbox checked={h.active} onChange={(e) => onChange(h.key, { active: e.target.checked })} aria-label="Aktywny" />
              </td>
            </tr>
            );
          })}
        </tbody>
        <tfoot className="bg-zinc-50 text-zinc-700">
          <tr>
            <td className="p-2 font-medium">Razem: {houses.length} domków</td>
            <td className="p-2 tabular-nums">{totals.cap}</td>
            <td />
            <td className="p-2 tabular-nums">{totals.taken}</td>
            <td colSpan={2} />
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

/** REQ-MAP-007: import CSV (aktualizacja domków po nazwie; zapis przyciskiem „Zapisz”). */
function CsvImport({ onApply }: { onApply: (rows: HouseCsvRow[]) => string[] }) {
  const [text, setText] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <details className="rounded-lg border border-zinc-200 bg-white p-4">
      <summary className="cursor-pointer text-sm font-medium">Import CSV (masowa zmiana slotów / cen)</summary>
      <div className="mt-3 space-y-2">
        <p className="text-xs text-zinc-500">
          Format: <code>nazwa;sloty;cena_zl;aktywny;min_osob</code> — np. <code>Domek 7;6;300;tak;4</code> (<code>min_osob</code> = <code>-</code> usuwa minimum). Domki dopasowywane po nazwie; puste pole = bez
          zmian. Po imporcie kliknij „Zapisz”.
        </p>
        <Textarea rows={5} value={text} onChange={(e) => setText(e.target.value)} placeholder={"nazwa;sloty;cena;aktywny\nDomek 1;6;300;tak"} aria-label="CSV" />
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            const { rows, errors } = parseHouseCsv(text);
            const missing = onApply(rows);
            const problems = [...errors, ...missing.map((m) => `Nie znaleziono domku „${m}”`)];
            setMsg(
              problems.length
                ? { ok: false, text: `Zaimportowano ${rows.length - missing.length}. Problemy: ${problems.join("; ")}` }
                : { ok: true, text: `Zaimportowano ${rows.length} wierszy — kliknij „Zapisz”.` },
            );
          }}
        >
          Zastosuj
        </Button>
        {msg && <Alert variant={msg.ok ? "success" : "warning"}>{msg.text}</Alert>}
      </div>
    </details>
  );
}
