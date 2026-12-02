// k6 load test of a LOCAL copy of Skillwill Santa: students sign in with test accounts and save wishlist items.
//
//   1. node scripts/k6/create-students.mjs 31 students.json            (test accounts; keep the file out of git)
//   2. k6 run --env BASE_URL=http://localhost:3200 --env ADD_ITEM_ACTION_ID=<id> --env STUDENTS_FILE=<abs path> \
//             --env SUMMARY_OUT=summary.json scripts/k6/wishlist-load.js
//      The id of the save action is in .next/server/server-reference-manifest.json (exportedName "addItemAction").
//
// Phase "one": ONE student proves the flow (sign in, save, read back). If it fails, the whole test aborts before the ramp.
// Phase "ramp": ramps to 30 concurrent students. Each signs in once (retrying on 429 like the sign-in form), then
// repeatedly saves a wishlist item (the real Next.js server action) and reads it back from the /wishlist page.
import http from "k6/http";
import { check, sleep } from "k6";
import { Trend, Rate, Counter } from "k6/metrics";
import exec from "k6/execution";

const BASE = (__ENV.BASE_URL || "http://localhost:3200").replace(/\/+$/, "");
if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(BASE)) throw new Error("this test only targets a local copy of the app");
const ACTION_ID = __ENV.ADD_ITEM_ACTION_ID;
if (!ACTION_ID) throw new Error("set ADD_ITEM_ACTION_ID (see the header of this file)");
const FILE = JSON.parse(open(__ENV.STUDENTS_FILE));
const RUN = FILE.run;
const TAG = __ENV.RUN_TAG || Date.now().toString(36); // makes item names unique per test run
const STUDENTS = FILE.students; // 31 accounts: 0..29 for the ramp, 30 for the single-student check

// Latency trends hold only SUCCESSFUL operations; failures are counted in the matching Rate.
const signInMs = new Trend("sign_in_ms", true);
const signInAttemptFailed = new Rate("sign_in_attempt_failed"); // per HTTP attempt (429 counts as failed)
const signInStudentFailed = new Rate("sign_in_student_failed"); // per student, after the automatic retries
const signInRateLimited = new Counter("sign_in_rate_limited");
const saveMs = new Trend("wishlist_save_ms", true);
const saveFailed = new Rate("wishlist_save_failed");
const readMs = new Trend("wishlist_read_ms", true);
const readbackFailed = new Rate("wishlist_readback_failed"); // saved item NOT visible on /wishlist
const studentsStarted = new Counter("students_started"); // one per virtual user that reached the sign-in step

export const options = {
  scenarios: {
    one_student: { executor: "per-vu-iterations", vus: 1, iterations: 1, maxDuration: "90s", exec: "oneStudent" },
    ramp_to_30: {
      executor: "ramping-vus",
      startVUs: 0,
      startTime: "30s",
      exec: "student",
      stages: [
        { duration: "20s", target: 10 },
        { duration: "20s", target: 30 },
        { duration: "60s", target: 30 },
        { duration: "10s", target: 0 },
      ],
      gracefulRampDown: "20s",
    },
  },
  thresholds: {
    students_started: ["count>=30"], // fail loudly if the ramp did not really start 30 students
    "sign_in_ms{phase:one}": ["max>=0"],
    "sign_in_attempt_failed{phase:one}": ["rate>=0"],
    "sign_in_student_failed{phase:one}": ["rate==0"],
    "sign_in_rate_limited{phase:one}": ["count>=0"],
    "wishlist_save_ms{phase:one}": ["max>=0"],
    "wishlist_save_failed{phase:one}": ["rate==0"],
    "wishlist_read_ms{phase:one}": ["max>=0"],
    "wishlist_readback_failed{phase:one}": ["rate==0"],
    "sign_in_ms{phase:ramp}": ["p(95)<2000"],
    "sign_in_attempt_failed{phase:ramp}": ["rate>=0"],
    "sign_in_student_failed{phase:ramp}": ["rate==0"],
    "sign_in_rate_limited{phase:ramp}": ["count>=0"],
    "wishlist_save_ms{phase:ramp}": ["p(95)<2000"],
    "wishlist_save_failed{phase:ramp}": ["rate<0.01"],
    "wishlist_read_ms{phase:ramp}": ["max>=0"],
    "wishlist_readback_failed{phase:ramp}": ["rate==0"],
  },
};

// Cookies are passed explicitly so every request is independent of k6's cookie jar rules (the app runs on http).
const freshJar = () => new http.CookieJar();
const cookieHeader = (res) => Object.keys(res.cookies).map((n) => `${n}=${res.cookies[n][0].value}`).join("; ");

function signIn(student, phase) {
  for (let attempt = 1; attempt <= 6; attempt++) {
    const res = http.post(`${BASE}/api/auth/sign-in/email`, JSON.stringify({ email: student.email, password: student.password }), {
      headers: { "Content-Type": "application/json", Origin: BASE },
      jar: freshJar(),
      redirects: 0,
      tags: { name: "sign_in" },
    });
    const cookie = cookieHeader(res);
    const ok = res.status === 200 && cookie.indexOf("session_token") !== -1;
    signInAttemptFailed.add(!ok, { phase });
    if (ok) {
      signInMs.add(res.timings.duration, { phase });
      signInStudentFailed.add(false, { phase });
      return cookie;
    }
    if (res.status === 429) {
      signInRateLimited.add(1, { phase });
      sleep(4 + Math.random() * 8); // the same 4-12 s random wait the sign-in form uses
      continue;
    }
    break;
  }
  signInStudentFailed.add(true, { phase });
  return null;
}

function saveAndReadBack(cookie, label, seq, phase) {
  const name = `k6 ${RUN} ${TAG} ${label} #${seq}`;
  const payload = JSON.stringify([{ name, note: "k6 load test item", url: `https://example.com/k6/${label}/${seq}`, priceGel: 10 + (seq % 40) }]);
  const save = http.post(`${BASE}/wishlist`, payload, {
    headers: { "Content-Type": "text/plain;charset=UTF-8", Accept: "text/x-component", "Next-Action": ACTION_ID, Origin: BASE, Cookie: cookie },
    jar: freshJar(),
    redirects: 0,
    tags: { name: "wishlist_save" },
  });
  const saved = save.status === 200 && String(save.body).indexOf('"ok":true') !== -1;
  saveFailed.add(!saved, { phase });
  if (!saved) return { saved: false, found: false, name };
  saveMs.add(save.timings.duration, { phase });

  const read = http.get(`${BASE}/wishlist`, { headers: { Cookie: cookie }, jar: freshJar(), redirects: 0, tags: { name: "wishlist_read" } });
  const found = read.status === 200 && String(read.body).indexOf(name) !== -1;
  readbackFailed.add(!found, { phase });
  if (read.status === 200) readMs.add(read.timings.duration, { phase });
  return { saved: true, found, name };
}

// Phase "one": prove the flow with a single student before any load.
export function oneStudent() {
  const cookie = signIn(STUDENTS[30], "one");
  if (!cookie) exec.test.abort("single-student check failed: could not sign in");
  const r = saveAndReadBack(cookie, "one", 1, "one");
  check(r, { "single student: item saved": (x) => x.saved, "single student: item read back": (x) => x.found });
  if (!r.saved || !r.found) exec.test.abort("single-student check failed: save or read-back failed");
}

// Phase "ramp": one student per virtual user; the session is kept for the whole test.
let session = null;
let seq = 0;
export function student() {
  // k6 reuses virtual-user numbers across scenarios, so a ramp VU can be numbered anywhere in 1..31. Mapping the
  // number onto the 31 accounts gives every concurrent virtual student its own account.
  const studentNo = ((exec.vu.idInTest - 1) % STUDENTS.length) + 1; // 1..31
  const account = STUDENTS[studentNo - 1];
  if (!session) {
    studentsStarted.add(1);
    session = signIn(account, "ramp");
    if (!session) {
      sleep(5);
      return;
    }
  }
  seq += 1;
  saveAndReadBack(session, "s" + studentNo, seq, "ramp");
  sleep(2 + Math.random() * 2); // think time between saves
}

const ms = (m, key) => (m && m.values && m.values[key] !== undefined ? Math.round(m.values[key]) + " ms" : "n/a");
const pct = (m) => (m && m.values && m.values.rate !== undefined ? (m.values.rate * 100).toFixed(1) + "%" : "n/a");
const cnt = (m, key) => (m && m.values ? m.values[key] : 0);

export function handleSummary(data) {
  const M = data.metrics;
  const line = (phase) => {
    const si = M["sign_in_ms{phase:" + phase + "}"];
    const sa = M["wishlist_save_ms{phase:" + phase + "}"];
    const rd = M["wishlist_read_ms{phase:" + phase + "}"];
    const attemptsFailed = M["sign_in_attempt_failed{phase:" + phase + "}"];
    const studentFailed = M["sign_in_student_failed{phase:" + phase + "}"];
    const saveF = M["wishlist_save_failed{phase:" + phase + "}"];
    const readF = M["wishlist_readback_failed{phase:" + phase + "}"];
    const limited = M["sign_in_rate_limited{phase:" + phase + "}"];
    const attempts = cnt(attemptsFailed, "passes") + cnt(attemptsFailed, "fails");
    const saves = cnt(saveF, "passes") + cnt(saveF, "fails");
    const reads = cnt(readF, "passes") + cnt(readF, "fails");
    return [
      "  SIGN-IN",
      "    attempts: " + attempts + "  | attempt failure rate: " + pct(attemptsFailed) + "  (rate-limited 429 replies: " + cnt(limited, "count") + ")",
      "    students unable to sign in after the automatic retries: " + pct(studentFailed),
      "    p95 response time (successful sign-ins): " + ms(si, "p(95)") + "   median " + ms(si, "med") + "   max " + ms(si, "max"),
      "  WISHLIST SAVE",
      "    saves attempted: " + saves + "  | failure rate: " + pct(saveF),
      "    p95 response time (successful saves): " + ms(sa, "p(95)") + "   median " + ms(sa, "med") + "   max " + ms(sa, "max"),
      "  READ-BACK (open /wishlist and look for the item just saved)",
      "    checked: " + reads + "  | not found: " + pct(readF),
      "    p95 response time: " + ms(rd, "p(95)") + "   median " + ms(rd, "med"),
    ].join("\n");
  };
  const text = [
    "",
    "================ k6 RESULTS: " + BASE + " ================",
    "PHASE 1: ONE STUDENT (flow check)",
    line("one"),
    "",
    "PHASE 2: RAMP TO 30 CONCURRENT STUDENTS   (students started: " + cnt(M["students_started"], "count") + ")",
    line("ramp"),
    "",
  ].join("\n");
  const out = {};
  out.stdout = text;
  out[__ENV.SUMMARY_OUT || "summary.json"] = JSON.stringify(data, null, 2);
  return out;
}
