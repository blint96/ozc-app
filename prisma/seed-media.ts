/**
 * Generowane grafiki demo (plan ośrodka i „zdjęcia” aut) — bez zewnętrznych plików.
 * Przechodzą przez ten sam pipeline uploadu co pliki admina.
 */
import type { PrismaClient, User } from "@prisma/client";
import sharp from "sharp";
import { storeCarPhoto, storeMapImage } from "../src/server/uploads";

const W = 1600;
const H = 1000;

type Rect = { x: number; y: number; w: number; h: number };

const HOUSES: { name: string; capacity: number; price: number; rect?: Rect; poly?: [number, number][]; active?: boolean; desc?: string }[] = [
  { name: "Domek 1", capacity: 4, price: 30000, rect: { x: 180, y: 140, w: 110, h: 80 } },
  { name: "Domek 2", capacity: 4, price: 30000, rect: { x: 320, y: 140, w: 110, h: 80 } },
  { name: "Domek 3", capacity: 2, price: 35000, rect: { x: 460, y: 140, w: 90, h: 80 }, desc: "Kameralny domek dla dwojga." },
  { name: "Domek 4", capacity: 6, price: 28000, rect: { x: 580, y: 130, w: 140, h: 95 } },
  { name: "Domek 5", capacity: 6, price: 28000, rect: { x: 750, y: 130, w: 140, h: 95 } },
  { name: "Domek 6", capacity: 4, price: 30000, rect: { x: 180, y: 300, w: 110, h: 80 } },
  { name: "Domek 7", capacity: 4, price: 30000, rect: { x: 320, y: 300, w: 110, h: 80 }, desc: "Przy samym placu wystawowym. Łazienka w domku." },
  { name: "Domek 8", capacity: 8, price: 25000, poly: [[460, 290], [620, 290], [620, 340], [540, 340], [540, 400], [460, 400]], desc: "Duży domek w kształcie litery L, 2 sypialnie, kuchnia." },
  { name: "Domek 9", capacity: 4, price: 30000, rect: { x: 180, y: 460, w: 110, h: 80 } },
  { name: "Domek 10", capacity: 4, price: 30000, rect: { x: 320, y: 460, w: 110, h: 80 } },
  { name: "Domek 11", capacity: 3, price: 32000, rect: { x: 460, y: 460, w: 100, h: 80 } },
  { name: "Domek 12", capacity: 5, price: 29000, rect: { x: 180, y: 620, w: 120, h: 85 } },
  { name: "Domek 13", capacity: 5, price: 29000, rect: { x: 330, y: 620, w: 120, h: 85 } },
  { name: "Domek 14", capacity: 6, price: 27000, rect: { x: 480, y: 620, w: 130, h: 85 } },
  { name: "Domek 15", capacity: 4, price: 30000, rect: { x: 640, y: 620, w: 110, h: 85 }, active: false, desc: "Domek organizatorów — niedostępny do rezerwacji." },
];

const POIS: { label: string; icon: string; rect: Rect }[] = [
  { label: "Parking", icon: "🅿️", rect: { x: 1000, y: 120, w: 260, h: 160 } },
  { label: "Plac wystawowy", icon: "🚗", rect: { x: 820, y: 330, w: 330, h: 200 } },
  { label: "Scena", icon: "🎤", rect: { x: 1220, y: 380, w: 140, h: 90 } },
  { label: "Toalety", icon: "🚻", rect: { x: 820, y: 600, w: 90, h: 60 } },
];

function rectPts(r: Rect): [number, number][] {
  return [
    [r.x, r.y],
    [r.x + r.w, r.y],
    [r.x + r.w, r.y + r.h],
    [r.x, r.y + r.h],
  ];
}
const norm = (pts: [number, number][]) => pts.map(([x, y]) => [+(x / W).toFixed(5), +(y / H).toFixed(5)] as [number, number]);

function mapSvg(): string {
  const houses = HOUSES.map((h) => {
    const pts = h.poly ?? rectPts(h.rect!);
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
    const cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    return `<polygon points="${pts.map((p) => p.join(",")).join(" ")}" fill="#a16207" stroke="#451a03" stroke-width="3"/>
      <polygon points="${pts.map((p) => `${p[0] + 6},${p[1] + 6}`).join(" ")}" fill="none" stroke="#78350f" stroke-width="1" opacity=".5"/>
      <text x="${cx}" y="${cy + 8}" font-size="26" font-family="sans-serif" font-weight="bold" text-anchor="middle" fill="#fff7ed">${h.name.replace("Domek ", "")}</text>`;
  }).join("\n");
  const pois = POIS.map(
    (p) => `<rect x="${p.rect.x}" y="${p.rect.y}" width="${p.rect.w}" height="${p.rect.h}" rx="8" fill="#d4d4d8" stroke="#52525b" stroke-width="2"/>
      <text x="${p.rect.x + p.rect.w / 2}" y="${p.rect.y + p.rect.h / 2 + 8}" font-size="24" font-family="sans-serif" text-anchor="middle" fill="#27272a">${p.label}</text>`,
  ).join("\n");
  const trees = Array.from({ length: 70 }, (_, i) => {
    const x = (i * 337) % W;
    const y = (i * 211 + 37) % H;
    if (x > 150 && x < 1400 && y > 100 && y < 760) return "";
    return `<circle cx="${x}" cy="${y}" r="${14 + (i % 4) * 4}" fill="#166534" opacity=".85"/>`;
  }).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect width="${W}" height="${H}" fill="#86efac"/>
  <ellipse cx="1350" cy="850" rx="330" ry="160" fill="#38bdf8" stroke="#0369a1" stroke-width="4"/>
  <text x="1350" y="860" font-size="30" font-family="sans-serif" text-anchor="middle" fill="#0c4a6e">Jezioro</text>
  <path d="M0 260 H1600 M0 580 H950 M140 0 V1000 M940 0 V760 M940 760 Q1000 800 1040 1000" stroke="#e7e5e4" stroke-width="34" fill="none"/>
  <path d="M0 260 H1600 M0 580 H950 M140 0 V1000 M940 0 V760 M940 760 Q1000 800 1040 1000" stroke="#a8a29e" stroke-width="2" stroke-dasharray="14 12" fill="none"/>
  ${trees}
  ${pois}
  ${houses}
  <text x="30" y="980" font-size="22" font-family="sans-serif" fill="#14532d">Ośrodek „Leśna Polana” — plan demo</text>
</svg>`;
}

export async function seedMapAndHouses(db: PrismaClient, eventId: string) {
  const img = await storeMapImage(Buffer.from(mapSvg()), eventId);
  const map = await db.siteMap.create({ data: { eventId, imagePath: img.path, width: img.width, height: img.height } });
  for (const p of POIS) {
    await db.mapPoi.create({ data: { mapId: map.id, label: p.label, icon: p.icon, shape: norm(rectPts(p.rect)) } });
  }
  const houses = [];
  for (const [i, h] of HOUSES.entries()) {
    houses.push(
      await db.house.create({
        data: {
          eventId,
          name: h.name,
          capacity: h.capacity,
          pricePerSlot: h.price,
          description: h.desc ?? `Domek ${h.capacity}-osobowy z tarasem.`,
          active: h.active ?? true,
          shape: norm(h.poly ?? rectPts(h.rect!)),
          sortOrder: i,
        },
      }),
    );
  }
  return houses;
}

const CARS = [
  { name: "Toyota Supra MK4", color: "#dc2626", year: 1997, n: 3 },
  { name: "Nissan Skyline R34 GT-R", color: "#2563eb", year: 1999, n: 2 },
  { name: "Mazda MX-5 NA", color: "#16a34a", year: 1991, n: 2 },
  { name: "BMW E30 M3", color: "#f5f5f4", year: 1988, n: 2 },
  { name: "Fiat 126p", color: "#facc15", year: 1985, n: 1 },
  { name: "Honda Civic EK9 Type R", color: "#fafafa", year: 1998, n: 2 },
  { name: "Volkswagen Golf GTI Mk2", color: "#18181b", year: 1989, n: 1 },
  { name: "Subaru Impreza WRX STI", color: "#1d4ed8", year: 2004, n: 2 },
  { name: "Polonez Caro", color: "#9a3412", year: 1993, n: 1 },
  { name: "Porsche 911 (964)", color: "#a1a1aa", year: 1991, n: 3 },
];

function carSvg(name: string, color: string, variant: number): string {
  const bgs = [
    ["#0f172a", "#334155"],
    ["#7c2d12", "#fdba74"],
    ["#14532d", "#bbf7d0"],
  ][variant % 3];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1067" viewBox="0 0 1600 1067">
  <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${bgs[0]}"/><stop offset="1" stop-color="${bgs[1]}"/></linearGradient></defs>
  <rect width="1600" height="1067" fill="url(#g)"/>
  <rect y="760" width="1600" height="307" fill="#3f3f46"/>
  <g transform="translate(${200 + variant * 40} ${variant === 1 ? 300 : 340}) scale(${variant === 2 ? 1.05 : 1})">
    <path d="M60 380 Q40 300 140 280 L360 250 Q460 130 640 120 L860 120 Q980 130 1060 250 L1160 270 Q1220 290 1210 380 Z" fill="${color}" stroke="#09090b" stroke-width="8"/>
    <path d="M400 255 Q480 160 640 150 L740 150 L740 255 Z M770 150 L860 150 Q950 160 1010 255 L770 255 Z" fill="#bae6fd" stroke="#09090b" stroke-width="6"/>
    <circle cx="300" cy="390" r="95" fill="#18181b"/><circle cx="300" cy="390" r="50" fill="#d4d4d8"/>
    <circle cx="960" cy="390" r="95" fill="#18181b"/><circle cx="960" cy="390" r="50" fill="#d4d4d8"/>
  </g>
  <text x="800" y="140" font-size="72" font-family="sans-serif" font-weight="bold" text-anchor="middle" fill="#fff">${name}</text>
  <text x="800" y="1010" font-size="36" font-family="sans-serif" text-anchor="middle" fill="#e4e4e7">zdjęcie ${variant + 1}</text>
</svg>`;
}

export async function seedCars(db: PrismaClient, eventId: string, owners: User[]) {
  const cars = [];
  for (const [i, c] of CARS.entries()) {
    const owner = i < owners.length ? owners[i] : null;
    const car = await db.car.create({
      data: {
        eventId,
        name: c.name,
        year: c.year,
        startNumber: i + 1,
        ownerName: owner ? owner.nickname : "Gość zlotu",
        ownerUserId: owner?.id ?? null,
        description: `${c.name} z ${c.year} roku. Auto prezentowane na zlocie OZC.`,
        visible: true,
        sortOrder: i,
      },
    });
    for (let v = 0; v < c.n; v++) {
      const jpg = await sharp(Buffer.from(carSvg(c.name, c.color, v))).jpeg({ quality: 90 }).toBuffer();
      const { full, thumb } = await storeCarPhoto(jpg, eventId);
      await db.carPhoto.create({
        data: {
          carId: car.id,
          fullPath: full.path,
          thumbPath: thumb.path,
          width: full.width,
          height: full.height,
          sortOrder: v,
          isMain: v === 0,
        },
      });
    }
    cars.push(car);
  }
  // auto ukryte (REQ-CAR-007)
  await db.car.create({ data: { eventId, name: "Niespodzianka (ukryte)", visible: false, sortOrder: 99 } });
  return cars;
}
