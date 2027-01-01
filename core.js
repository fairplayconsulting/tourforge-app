// The rules of the phone logger, without any screen code, so that they can be tested.
// Dates are 'YYYY-MM-DD' strings. Results keep the target they were played against.
export const SCHEMA = 1;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);

export const empty = () => ({ app: 'tourforge-phone', schema: SCHEMA, results: [], days: {}, drills: {}, backupAt: null });
export const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const toDate = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const shift = (k, n) => { const d = toDate(k); d.setDate(d.getDate() + n); return key(d); };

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
    target: q ? drill.target : null, low: !!drill.low, min: drill.min, shots: [], score: null, done: false, at };
}
/** Adds one entry and settles the score when the drill is complete. */
export function enter(r, value, at) {
  if (r.done) return r;
  const shots = r.seq ? [...r.shots, value] : [];
  return settle({ ...r, shots, at }, true);
}
export const undo = (r, at) => settle({ ...r, shots: r.shots.slice(0, -1), at }, false);
function settle(r, entered) {
  const q = r.seq, s = r.shots;
  const done = !q ? entered : q.num ? s.length > 0 : q.streak ? tail(s) >= q.streak : s.length >= size(q);
  const score = !done || !q ? null : r.rule === 'length' ? s.length : r.rule === 'ones' ? s.filter((x) => x === 1).length : s.reduce((a, b) => a + b, 0);
  return { ...r, done, score };
}
export const meets = (r, x = r.score) => (r.low ? x <= r.target : x >= r.target);
export const best = (low, a) => (low ? Math.min(...a) : Math.max(...a));

export const live = (s) => s.results.filter((r) => !r.removed);
export const current = (s, date, drill) => live(s).filter((r) => r.date === date && r.drill === drill).at(-1);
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
const str = (x) => (typeof x === 'string' ? x : '');
function parse(text) { let p; try { p = JSON.parse(text); } catch { throw new Error('file'); } if (!isObj(p)) throw new Error('file'); return p; }

/** Joins a backup with what is on the phone. Nothing on the phone is lost: the later entry wins. */
export function restore(s, text) {
  const b = parse(text);
  if (b.app !== 'tourforge-phone' || !Array.isArray(b.results) || !isObj(b.days) || !isObj(b.drills)) throw new Error('file');
  if (b.schema > SCHEMA) throw new Error('newer');
  for (const r of b.results) if (!isObj(r) || typeof r.id !== 'string' || !DAY.test(r.date) || typeof r.drill !== 'string' || !Array.isArray(r.shots) || !isObj(r.name)) throw new Error('file');
  for (const [k, d] of Object.entries(b.days)) if (!DAY.test(k) || !isObj(d) || !Array.isArray(d.drills) || !Array.isArray(d.tasks)) throw new Error('file');
  const later = (a, c) => (!a || (c.at ?? '') > (a.at ?? '') ? c : a);
  const results = new Map(s.results.map((r) => [r.id, r]));
  for (const r of b.results) results.set(r.id, later(results.get(r.id), r));
  const join = (x, y) => { const o = { ...x }; for (const k of Object.keys(y)) o[k] = later(o[k], y[k]); return o; };
  return { ...s, results: [...results.values()], days: join(s.days, b.days), drills: join(s.drills, b.drills) };
}

/** Plain text for the coach. */
export function summary(s, from, to, L, w) {
  const out = [], days = new Set([...Object.keys(s.days), ...live(s).map((r) => r.date)]);
  for (const k of [...days].filter((d) => d >= from && d <= to).sort()) {
    const d = s.days[k], lines = [];
    for (const r of live(s).filter((x) => x.date === k && x.done)) {
      const n = r.name[L] ?? r.name.en;
      let t = r.score === null ? w.marked : `${r.score} (${w.target.toLowerCase()} ${r.target}, ${meets(r) ? w.hit.toLowerCase() : w.miss.toLowerCase()})`;
      if (r.rule === 'ones') t += r.seq.opts.filter((o) => o.v !== 1).map((o) => `, ${o[L].toLowerCase()} ${r.shots.filter((x) => x === o.v).length}`).join('');
      lines.push(`- ${n}: ${t}`);
    }
    for (const t of d?.tasks ?? []) {
      const v = Object.entries(t.values).filter(([, x]) => x).map(([f, x]) => (f ? `${f}: ${x}` : x));
      if (v.length) lines.push(`- ${t.text}: ${v.join(', ')}`);
    }
    if (d?.keep) lines.push(`- ${w.keep}: ${d.keep}`);
    if (lines.length) out.push([w.day(toDate(k)) + (d?.title ? `, ${d.title}` : ''), ...lines].join('\n'));
  }
  return out.join('\n\n');
}
