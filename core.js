// The rules of the phone logger, without any screen code, so that they can be tested.
// Dates are 'YYYY-MM-DD' strings. Results keep the target they were played against.
import { okHole } from './book.js';
export const SCHEMA = 1;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);

export const empty = () => ({ app: 'tourforge-phone', schema: SCHEMA, results: [], days: {}, drills: {}, book: {}, history: null, backupAt: null });
export const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const toDate = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const shift = (k, n) => { const d = toDate(k); d.setDate(d.getDate() + n); return key(d); };

/** A text in the language asked for. Entries saved before a language existed find it through their English original. */
const known = new Map();
export function learn(o) {
  if (Array.isArray(o)) o.forEach(learn);
  else if (isObj(o)) { if ('en' in o) known.set(JSON.stringify(o.en), o); else Object.values(o).forEach(learn); }
}
export const tr = (o, L) => (isObj(o) ? o[L] ?? known.get(JSON.stringify(o.en))?.[L] ?? o.en : o);

/** The library: the drills shipped with the app, with her and the coach's changes on top. */
export function library(shipped, changes) {
  const out = shipped.map((d) => {
    const c = changes[d.id];
    return c ? { ...d, ...c, name: { ...d.name, ...c.name }, how: { ...d.how, ...c.how }, edited: true } : { ...d, v: 1 };
  });
  for (const [id, c] of Object.entries(changes)) if (c.own && !c.removed) out.push({ ...c, id });
  return out;
}

const tail = (a) => { let n = 0; while (n < a.length && a[a.length - 1 - n] === 1) n++; return n; };
export const size = (q) => (q.stations ? q.stations.length * q.each : 0);
export const streak = tail;

export function start(drill, date, id, at) {
  const q = drill.seq;
  return { id, date, drill: drill.id, v: drill.v ?? 1, name: drill.name, seq: q ?? null, rule: drill.score ?? null,
    target: q ? drill.target ?? null : null, low: !!drill.low, min: drill.min, shots: [], score: null, done: false, at };
}
/** How the next ball is scored. A drill already begun takes corrected buttons from the library, never another layout. */
export function entries(r, drill) {
  const a = r?.seq, b = drill.seq; if (!a) return b;
  const same = b && (a.stations?.length === b.stations?.length && a.each === b.each && a.streak === b.streak && a.num === b.num);
  return !r.done && same ? b : a;
}
/** Adds one entry and settles the score when the drill is complete. */
export function enter(r, value, at) {
  if (r.done) return r;
  const shots = r.seq ? [...r.shots, value] : [];
  return settle({ ...r, shots, at }, true);
}
/** Corrects one ball of any result, finished or not; without a value the ball is taken out. The target stays as it was.
 *  A run that is now complete earlier ends there; one that is broken, or a ball short, is open again. */
export function fix(r, i, value, at) {
  if (!(i >= 0 && i < r.shots.length)) return r;
  let shots = value === undefined ? r.shots.filter((_, k) => k !== i) : r.shots.map((x, k) => (k === i ? value : x));
  const n = r.seq?.streak, end = n ? shots.findIndex((_, k) => tail(shots.slice(0, k + 1)) >= n) : -1;
  if (end >= 0) shots = shots.slice(0, end + 1);
  return settle({ ...r, shots, at }, true);
}
/** Deletes a result: the scores go, and an empty marker stays so that an older backup cannot bring them back. */
export const erase = (r, at) => ({ id: r.id, date: r.date, drill: r.drill, name: {}, shots: [], score: null, done: false, removed: true, at });
export const undo = (r, at) => settle({ ...r, shots: r.shots.slice(0, -1), at }, false);
function settle(r, entered) {
  const q = r.seq, s = r.shots;
  const done = !q ? entered : q.num ? s.length > 0 : q.streak ? tail(s) >= q.streak : s.length >= size(q);
  const score = !done || !q ? null : r.rule === 'length' ? s.length : r.rule === 'saves' ? s.filter((x) => x <= q.good).length : r.rule === 'ones' ? s.filter((x) => x === 1).length : s.reduce((a, b) => a + b, 0);
  return { ...r, done, score };
}
// A drill can start without a target (null): then nothing is missed.
export const hasTarget = (r) => typeof r.target === 'number';
export const meets = (r, x = r.score) => (!hasTarget(r) ? true : r.low ? x <= r.target : x >= r.target);
export const best = (low, a) => (low ? Math.min(...a) : Math.max(...a));

export const live = (s) => s.results.filter((r) => !r.removed);
export const current = (s, date, drill) => live(s).filter((r) => r.date === date && r.drill === drill).at(-1);
/** Every result of one drill, the newest first, unfinished ones included. */
export const attempts = (s, drill) => live(s).filter((r) => r.drill === drill && (r.done || r.shots.length)).reverse().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
export const history = (s, drill) => live(s).filter((r) => r.drill === drill && r.done && r.score !== null)
  .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

/** Loads a training plan. What she has already written on a day is kept. */
export function loadPlan(s, text, at) {
  const p = parse(text);
  if (p.app !== 'tourforge-plan' || !isObj(p.days)) throw new Error('plan');
  const days = { ...s.days };
  for (const [k, d] of Object.entries(p.days)) {
    if (!DAY.test(k) || !isObj(d)) throw new Error('plan');
    const old = days[k], written = new Map((old?.tasks ?? []).map((t) => [t.text, t.values]));
    days[k] = { title: str(d.title), note: str(d.note), drills: (d.drills ?? []).map(String), keep: old?.keep ?? '', at,
      tasks: (d.tasks ?? []).map((t) => ({ text: str(t.text), fields: (t.fields ?? []).map(String), values: written.get(str(t.text)) ?? {} })) };
    for (const t of old?.tasks ?? []) if (Object.values(t.values).some(Boolean) && !days[k].tasks.some((n) => n.text === t.text)) days[k].tasks.push(t);
  }
  return { ...s, days };
}

/** Loads her history: rounds, season figures and rankings. Results, plans and drills are not touched. */
export function loadHistory(s, text, at) {
  const p = parse(text);
  if (p.app !== 'tourforge-history') throw new Error('history');
  if (p.schema > SCHEMA) throw new Error('newer');
  return { ...s, history: readHistory({ ...p, at }) };
}
const n = (x) => typeof x === 'number' && Number.isFinite(x), day = (x) => typeof x === 'string' && DAY.test(x);
function readHistory(h) {
  const list = (a, ok) => Array.isArray(a) && a.every((x) => isObj(x) && ok(x));
  const good = isObj(h) && n(h.season) && isObj(h.average) && n(h.average.score) && n(h.average.rounds)
    && list(h.rounds, (r) => (r.date === null || day(r.date)) && typeof r.event === 'string' && n(r.score) && n(r.against) && (r.other === undefined || n(r.other)))
    && list(h.form, (f) => day(f.date) && n(f.v)) && list(h.seasons, (y) => n(y.year) && n(y.rounds) && n(y.score))
    && list(h.stats, (x) => typeof x.id === 'string' && n(x.value) && n(x.bench) && x.bench > 0 && (x.other === undefined || n(x.other)))
    && list(h.clubs, (c) => typeof c.club === 'string' && n(c.shots) && n(c.yards) && n(c.fairways))
    && (h.rank === null || (isObj(h.rank) && day(h.rank.asOf) && n(h.rank.world) && n(h.rank.national) && list(h.rank.lists, (l) => typeof l.label === 'string' && n(l.sum) && n(l.limit))));
  const more = (h.events === undefined || list(h.events, (e) => day(e.from) && day(e.to) && e.from <= e.to && typeof e.name === 'string' && ['in', 'open', 'clash', 'camp', 'school'].includes(e.status)))
    && (h.course === undefined || (isObj(h.course) && day(h.course.from) && day(h.course.until) && typeof h.course.name === 'string' && list(h.course.holes, (x) => n(x.n) && n(x.par) && n(x.m) && isObj(x.t) && (x.k === undefined || okHole(x.k)))));
  if (!good || !more) throw new Error('history');
  return h;
}

// Which drills train which season figure, the most direct first. Distance and score have no single drill, so they never lead.
export const TRAINS = { threeputts: ['ladder', 'lag'], scrambling: ['updown', 'landing', 'threeclubs', 'roughpitch'], sand: ['sand'], fairways: ['fairway', 'twoclubs'], greens: ['approach', 'depth', 'rough'] };
/** Where training can gain most: the figures at least 5% short of the women's benchmark, largest gap first.
 *  Where two readings exist the kinder one counts. The goal is halfway to the benchmark. */
export function focus(h) {
  return (h?.stats ?? []).filter((x) => TRAINS[x.id]).map((x) => {
    const mine = x.other === undefined ? x.value : x.low ? Math.min(x.value, x.other) : Math.max(x.value, x.other);
    return { id: x.id, low: !!x.low, gap: (x.low ? mine - x.bench : x.bench - mine) / x.bench, goal: (mine + x.bench) / 2, drills: TRAINS[x.id] };
  }).filter((x) => x.gap >= 0.05).sort((a, b) => b.gap - a.gap).slice(0, 3);
}
/** Any TourForge text: plan and history together, one of them, or a backup. Nothing changes unless all of it is good. */
export function loadAny(s, text, at) {
  const p = parse(text), days = (x) => Object.keys(x.days).length;
  if (p.app === 'tourforge-plan') return { s: loadPlan(s, text, at), days: days(p), rounds: 0 };
  if (p.app === 'tourforge-history') return { s: loadHistory(s, text, at), days: 0, rounds: p.rounds.length };
  if (p.app === 'tourforge-phone') return { s: restore(s, text), backup: true };
  if (p.app !== 'tourforge-data') throw new Error('none');
  if (p.schema > SCHEMA) throw new Error('newer');
  // The same message can be loaded twice: a day that already has a plan stays as she has it.
  if (p.plan?.app !== 'tourforge-plan' || !isObj(p.plan.days)) throw new Error('plan');
  const fresh = Object.fromEntries(Object.entries(p.plan.days).filter(([k]) => !s.days[k]?.title)), n = loadPlan(s, JSON.stringify({ ...p.plan, days: fresh }), at);
  for (const k of Object.keys(fresh)) n.days[k].drills = [...new Set([...n.days[k].drills, ...(s.days[k]?.drills ?? [])])];
  return { s: loadHistory(n, JSON.stringify(p.history ?? {}), at), days: days(p.plan), rounds: p.history.rounds.length, first: Object.keys(p.plan.days).sort() };
}
/** The next competition she is entered in, or the one being played. Undecided ones never shape the training. */
export const nextEvent = (h, date) => (h?.events ?? []).filter((e) => e.status === 'in' && e.to >= date).sort((a, b) => (a.from < b.from ? -1 : 1))[0];
export const daysTo = (a, b) => Math.round((toDate(b) - toDate(a)) / 864e5);
/** build: more than a week to go. week: 3 to 7 days. light: the last two days. play: the competition itself. */
export function phase(h, date) {
  const e = nextEvent(h, date), d = e ? daysTo(date, e.from) : Infinity;
  return d <= 0 ? 'play' : d <= 2 ? 'light' : d <= 7 ? 'week' : 'build';
}
/** A session of at most 90 minutes for a day without a plan: two drills for the first focus, one for each other focus,
 *  then one from the rest of the game, or a round on the range in the week before a competition.
 *  Drills on trial are never proposed. The last two days are putting only, and a competition day has none. The drill left longest comes first. It is only a proposal. */
export function suggest(s, lib, date) {
  const last = (id) => live(s).filter((r) => r.drill === id && r.done && r.date < date).reduce((m, r) => (r.date > m ? r.date : m), '');
  const usable = (id) => lib.find((d) => d.id === id && d.state !== 2);
  const order = (ids) => ids.filter(usable).sort((a, b) => (last(a) < last(b) ? -1 : last(a) > last(b) ? 1 : 0));
  const ph = phase(s.history, date), F = focus(s.history);
  if (ph === 'play' || !F.length) return [];
  if (ph === 'light') return ['ladder', 'gate', 'make'].filter(usable);
  const used = F.flatMap((f) => f.drills), rest = lib.filter((d) => d.seq && !d.trial && ['wedge', 'approach', 'driving'].includes(d.area) && !used.includes(d.id)).map((d) => d.id);
  const out = []; let min = 0;
  for (const id of [...F.flatMap((f, i) => order(f.drills).slice(0, i ? 1 : 2)), ...(ph === 'week' ? ['rangeround'].filter(usable) : order(rest).slice(0, 1))])
    if (min + usable(id).min <= 90) { out.push(id); min += usable(id).min; }
  return out;
}
const str = (x) => (typeof x === 'string' ? x : '');
function parse(text) { let p; try { p = JSON.parse(text); } catch { throw new Error('file'); } if (!isObj(p)) throw new Error('file'); return p; }

/** Joins a backup with what is on the phone. Nothing on the phone is lost: the later entry wins. */
export function restore(s, text) {
  const b = parse(text);
  if (b.app !== 'tourforge-phone' || !Array.isArray(b.results) || !isObj(b.days) || !isObj(b.drills)) throw new Error('file');
  if (b.schema > SCHEMA) throw new Error('newer');
  for (const r of b.results) if (!isObj(r) || typeof r.id !== 'string' || !DAY.test(r.date) || typeof r.drill !== 'string' || !Array.isArray(r.shots) || !isObj(r.name)) throw new Error('file');
  for (const [k, d] of Object.entries(b.days)) if (!DAY.test(k) || !isObj(d) || !Array.isArray(d.drills) || !Array.isArray(d.tasks)) throw new Error('file');
  if (b.book !== undefined && (!isObj(b.book) || !Object.values(b.book).every((x) => isObj(x) && typeof x.text === 'string'))) throw new Error('file');
  if (b.history) readHistory(b.history);
  const later = (a, c) => (!a || (c.at ?? '') > (a.at ?? '') ? c : a);
  const results = new Map(s.results.map((r) => [r.id, r]));
  for (const r of b.results) results.set(r.id, later(results.get(r.id), r));
  const join = (x, y) => { const o = { ...x }; for (const k of Object.keys(y)) o[k] = later(o[k], y[k]); return o; };
  return { ...s, results: [...results.values()], days: join(s.days, b.days), drills: join(s.drills, b.drills), book: join(s.book ?? {}, b.book ?? {}), history: b.history ? later(s.history, b.history) : s.history ?? null };
}

/** Plain text for the coach: scores and measured answers. What she writes in her own words (the daily note and the
 *  open questions) is private and stays on the phone. */
export function summary(s, from, to, L, w) {
  const out = [], days = new Set([...Object.keys(s.days), ...live(s).map((r) => r.date)]);
  for (const k of [...days].filter((d) => d >= from && d <= to).sort()) {
    const d = s.days[k], lines = [];
    for (const r of live(s).filter((x) => x.date === k && x.done)) {
      const n = tr(r.name, L);
      let t = r.score === null ? w.marked : !hasTarget(r) ? `${r.score} (${w.noT.toLowerCase()})` : `${r.score} (${w.target.toLowerCase()} ${r.target}, ${meets(r) ? w.hit.toLowerCase() : w.miss.toLowerCase()})`;
      if (r.rule === 'ones') t += r.seq.opts.filter((o) => o.v !== 1).map((o) => `, ${String(tr(o, L)).toLowerCase()} ${r.shots.filter((x) => x === o.v).length}`).join('');
      lines.push(`- ${n}: ${t}`);
    }
    for (const t of d?.tasks ?? []) {
      const v = Object.entries(t.values).filter(([f, x]) => f && x).map(([f, x]) => `${f}: ${x}`);
      if (v.length) lines.push(`- ${t.text}: ${v.join(', ')}`);
    }
    if (lines.length) out.push([w.day(toDate(k)) + (d?.title ? `, ${d.title}` : ''), ...lines].join('\n'));
  }
  return out.join('\n\n');
}
