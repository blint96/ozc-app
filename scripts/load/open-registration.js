// AC-OPS-004 / TV.5: 300 użytkowników otwiera mapę w ciągu minuty od otwarcia zapisów.
// Uruchomienie (lokalnie na stosie docker compose):
//   docker run --rm -i --network host -e BASE_URL=http://localhost -e SLUG=ozc-2026 grafana/k6 run - < scripts/load/open-registration.js
// Na VPS:  -e BASE_URL=https://zlot.example.pl
import http from "k6/http";
import { check, sleep } from "k6";

const BASE = __ENV.BASE_URL || "http://localhost";
const SLUG = __ENV.SLUG || "ozc-2026";

export const options = {
  scenarios: {
    open_map: {
      executor: "ramping-arrival-rate",
      startRate: 1,
      timeUnit: "1s",
      preAllocatedVUs: 100,
      maxVUs: 400,
      // ~300 nowych użytkowników w 60 s, ze szczytem w pierwszych sekundach
      stages: [
        { target: 15, duration: "10s" },
        { target: 5, duration: "30s" },
        { target: 2, duration: "20s" },
      ],
    },
  },
  thresholds: {
    http_req_duration: ["p(95)<1000"],
    http_req_failed: ["rate<0.01"],
    "checks{type:no5xx}": ["rate==1"],
  },
};

export default function () {
  const page = http.get(`${BASE}/e/${SLUG}/mapa`, { tags: { name: "map page" } });
  check(page, { "map 200": (r) => r.status === 200 }, { type: "status" });
  check(page, { "no 5xx": (r) => r.status < 500 }, { type: "no5xx" });
  const img = /href="(\/uploads\/[^"]+\.webp)"/.exec(page.body || "");
  if (img) {
    const r = http.get(`${BASE}${img[1]}`, { tags: { name: "map image" } });
    check(r, { "no 5xx": (x) => x.status < 500 }, { type: "no5xx" });
  }
  // polling obłożenia (REQ-MAP-025): kilka odświeżeń co ~3 s (w aplikacji co 15 s)
  for (let i = 0; i < 3; i++) {
    const o = http.get(`${BASE}/api/events/${SLUG}/occupancy`, { tags: { name: "occupancy" } });
    check(o, { "occupancy 200": (r) => r.status === 200 }, { type: "status" });
    check(o, { "no 5xx": (r) => r.status < 500 }, { type: "no5xx" });
    sleep(3);
  }
}
