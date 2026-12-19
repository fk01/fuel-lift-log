/* rot-core.js — the training queue as pure functions, shared by the app (train-week.js) and the Worker
   (Telegram training reminders). No DOM, no app globals: everything comes in as arguments.
   Plain script: sets globalThis.ROT. Loads before train-week.js. */
(function (G) {
  // the old fixed week (programs.js WEEK), for programs with no weekday list of their own
  const DEF_WEEK = { 1: "run", 2: "push", 3: "pull", 4: "bad", 6: "push2", 0: "pull2" };
  const isCardio = p => !!p && p.kind === "cardio";
  const slotOf = (k, p) => (p && p.slot) || k;
  const daysOf = (k, p, week) => { if (!p) return []; if (Array.isArray(p.days)) return p.days; const s = slotOf(k, p), w = week || DEF_WEEK; return Object.keys(w).filter(d => w[d] === s).map(Number); };
  const short = n => String(n || "").replace(/\s*\(.*\)\s*$/, "") || String(n || "");      // "Push A (Chest, …)" → "Push A"
  const norm = n => short(n).trim().toLowerCase();
  const weights = (progs, k) => k !== "free" && progs[k] && !isCardio(progs[k]) && (progs[k].ex || []).length;
  // stored plans are untrusted (sync, old versions): keep only well-formed ones, n clamped to 1-7, slots = strings
  const cleanPlans = sched => (sched && Array.isArray(sched.plans) ? sched.plans : []).filter(q => q && typeof q.id === "string" && typeof q.name === "string" && Array.isArray(q.slots))
    .map(q => ({ id: q.id, name: q.name.slice(0, 30), n: Math.max(1, Math.min(7, Math.round(+q.n) || 1)), slots: q.slots.map(x => (typeof x === "string" ? x : "")) }));
  const activePlan = sched => { const ps = cleanPlans(sched); return ps.find(q => q.id === (sched && sched.active)) || ps[0] || null; };
  // no plan: the weights programs in weekday order; Gym / Condo copies share a name and count as one step
  function legacyRotation(progs, week) {
    const ks = Object.keys(progs || {}).filter(k => weights(progs, k));
    const sched = ks.filter(k => daysOf(k, progs[k], week).length), use = sched.length ? sched : ks;
    const ord = k => { const d = daysOf(k, progs[k], week).map(x => (x + 6) % 7); return d.length ? Math.min(...d) : 9; };
    const m = new Map(); use.slice().sort((a, b) => ord(a) - ord(b)).forEach(k => { const n = progs[k].name; if (!m.has(n)) m.set(n, []); m.get(n).push(k); });
    return [...m.entries()].map(([name, keys]) => ({ name, keys }));
  }
  // plan: day slots 1..N, each holds a program name; the queue follows the slots, never the calendar
  function rotation(progs, sched, week) {
    progs = progs || {};
    const sc = activePlan(sched); if (!sc) return legacyRotation(progs, week);
    const out = [];
    for (let i = 0; i < sc.n; i++) { const nm = sc.slots[i]; if (!nm) continue;
      const keys = Object.keys(progs).filter(k => weights(progs, k) && norm(progs[k].name) === norm(nm));
      if (keys.length) out.push({ name: progs[keys[0]].name, keys, day: i + 1 }); }
    return out;
  }
  // where the queue stands: the last program done (by log date) and the next one in line
  function rotState(progs, sched, logs, week, nameOf) {
    progs = progs || {};
    const R = rotation(progs, sched, week); let last = -1, lastDate = "";
    const logName = l => (progs[l.prog] && progs[l.prog].name) || l.pn || (nameOf ? nameOf(l.prog) : "") || "";
    (logs || []).forEach(l => { const n = norm(logName(l)), j = R.findIndex(r => norm(r.name) === n); if (j >= 0 && l.date >= lastDate) { last = j; lastDate = l.date; } });
    return { R, last, lastDate, next: R.length ? (last + 1) % R.length : -1 };
  }
  G.ROT = { DEF_WEEK, isCardio, slotOf, daysOf, short, norm, cleanPlans, activePlan, legacyRotation, rotation, rotState };
})(typeof globalThis !== "undefined" ? globalThis : this);
