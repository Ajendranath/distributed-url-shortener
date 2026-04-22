// k6 run load-tests/redirect.js
import http from "k6/http";
import { check } from "k6";

export const options = {
  scenarios: {
    redirects: {
      executor: "constant-arrival-rate",
      rate: 1200,            // 1200 req/sec
      timeUnit: "1s",
      duration: "2m",
      preAllocatedVUs: 200,
      maxVUs: 800,
    },
  },
  thresholds: {
    http_req_duration: ["p(95)<50", "p(99)<150"],
    http_req_failed: ["rate<0.01"],
  },
};

const BASE = __ENV.BASE_URL || "http://localhost:3000";
const SHORT = __ENV.SHORT_ID || "abc1234";

export default function () {
  const res = http.get(`${BASE}/${SHORT}`, { redirects: 0 });
  check(res, { "is 302": (r) => r.status === 302 });
}
