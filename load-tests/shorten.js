import http from "k6/http";
import { check } from "k6";
export const options = { vus: 50, duration: "1m", thresholds: { http_req_duration: ["p(95)<200"] } };
const BASE = __ENV.BASE_URL || "http://localhost:3000";
export default function () {
  const r = http.post(`${BASE}/api/shorten`,
    JSON.stringify({ longUrl: `https://example.com/${Math.random()}` }),
    { headers: { "Content-Type": "application/json" } });
  check(r, { "201": (x) => x.status === 201 });
}
