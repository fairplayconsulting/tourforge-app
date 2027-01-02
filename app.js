import * as C from './core.js';
import * as B from './book.js';
import { unpack } from './unpack.js';
import { W } from './words.js';
import { DRILLS } from './drills.js';
import { LANGS, first, flags } from './flags.js';
C.learn(DRILLS);
const $ = (i) => document.getElementById(i), main = document.querySelector('main'), esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const VERSION = '11', BUILD = '11cd949fc35b';
const KEY = 'tourforge', now = () => new Date().toISOString(), today = () => C.key(new Date()), uid = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
let S = C.empty(), L = first(navigator.language), day = today(), week = today(), from = 'today', say = '', sure = false, all = false, next = '', typed = false, fresh = false, pick = null, gone = null, LIB = [];
const fail = (m) => { $('fail').textContent = m; $('fail').hidden = !m; };
try {
  const l = localStorage.getItem(KEY + '-lang'); if (LANGS.includes(l)) L = l;
  const raw = localStorage.getItem(KEY);
  if (raw) try { S = C.restore(C.empty(), raw); S.backupAt = JSON.parse(raw).backupAt ?? null; } catch { localStorage.setItem(`${KEY}-unread-${Date.now()}`, raw); fail(W[L].unread); }
} catch { fail(W[L].fail); }
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); fail(''); } catch { fail(W[L].fail); } }
navigator.storage?.persist?.().catch(() => {});
// A new version is fetched when the app opens or comes back to the front, and takes over at once: every entry is
// already saved. Only while a form is being filled in does it wait, and then it shows a button.
if ('serviceWorker' in navigator) {
  const sw = navigator.serviceWorker, had = !!sw.controller;
  sw.register('sw.js', { updateViaCache: 'none' }).then((reg) => document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); })).catch(() => {});
  sw.addEventListener('controllerchange', () => { if (!had) return; if (!busy()) return location.reload(); fresh = true; $('fresh').hidden = false; $('fresh').textContent = W[L].upd; });
  $('fresh').onclick = () => location.reload();
}
const busy = () => typed || /^#edit-/.test(location.hash);
// Another open copy of the app has saved: take its data, so that neither overwrites the other.
addEventListener('storage', (e) => { if (e.key !== KEY) return; if (!e.newValue) S = C.empty(); else try { S = C.restore(S, e.newValue); } catch { return; } draw(); });

const drill = (id) => LIB.find((d) => d.id === id);
const plan = (k) => S.days[k] ?? { title: '', note: '', drills: [], tasks: [], keep: '' };
const change = (k, o) => { S.days[k] = { ...plan(k), ...o, at: now() }; save(); };
const goal = (d) => (!d.seq || !C.hasTarget(d) ? '' : d.goal ? C.tr(d.goal, L).replace('{t}', d.target) : W[L].gOf(d.target, d.seq.num));
const put = (r) => { const i = S.results.findIndex((x) => x.id === r.id); i < 0 ? S.results.push(r) : (S.results[i] = r); save(); };
// A drill is listed if it was planned or if it was done on that day.
const listed = (k) => [...new Set([...plan(k).drills, ...C.live(S).filter((r) => r.date === k && (r.done || r.shots.length)).map((r) => r.drill)])].filter(drill);
const fin = (k, id) => !!C.current(S, k, id)?.done, mins = (a) => a.reduce((n, i) => n + drill(i).min, 0);
const fig = (v, l) => `<div><strong>${v}</strong>${l}</div>`, short = (k) => C.toDate(k).toLocaleDateString(W[L].loc, { weekday: 'short', day: 'numeric', month: 'short' });
// One ball on the screen, and whether it was a good one.
const right = (q, x) => (q.good ? x <= q.good : x === 1);
const mark = (q, r, x) => (q.points ? (x > 0 ? '+1' : x < 0 ? '−1' : 0) : r.rule === 'saves' ? (right(q, x) ? '✓' : '✗') : q.ball && !r.done ? x - 1 : q.hole ? x : right(q, x) ? '✓' : '✗');
const where = (t, q, i, tx = (o) => C.tr(o, L)) => (!q.stations ? `${t.ball} ${i + 1}` : q.hole ? `${q.ball ? t.ball : t.hole} ${i + 1}` : q.each === 1 ? tx(q.stations[i]) : `${tx(q.stations[Math.floor(i / q.each)])}, ${t.ball} ${(i % q.each) + 1}`);
const byId = (id) => C.live(S).find((r) => r.id === id);
const undone = (t) => (gone ? `<p class="say" role="status" style="margin-top:14px">${t.fxGone} <button class="link" type="button" data-a="bring">${t.fxBring}</button></p>` : '');
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const stale = () => C.live(S).some((r) => r.done && r.at > (S.backupAt ?? '')) && (!S.backupAt || Date.now() - Date.parse(S.backupAt) > 3 * 864e5);

const num = (x, d = 0) => x.toLocaleString(W[L].loc, { minimumFractionDigits: d, maximumFractionDigits: d }), plus = (x) => (x > 0 ? '+' : x < 0 ? '−' : '') + num(Math.abs(x), 1);
const date = (k, o = { day: 'numeric', month: 'long', year: 'numeric' }) => C.toDate(k).toLocaleDateString(W[L].loc, o);
const digits = { score: 2, threeputts: 1 };
// Only for today or later, and only where nothing has been planned.
const idea = () => { const p = plan(day); return day < today() || p.title || p.note || p.tasks.length || listed(day).length ? [] : C.suggest(S, LIB, day); };
const evs = (k) => (S.history?.events ?? []).filter((e) => e.from <= k && e.to >= k);
// The course notes are for preparing: on a competition day the app points to the paper book.
const course = (k) => { const c = S.history?.course; return !c || k < c.from || k > c.until ? null : [k, today()].some((d) => C.phase(S.history, d) === 'play') ? 'no' : 'yes'; };
const open = () => !!S.history?.course && course(today()) !== 'no' && course(day) !== 'no', holeOf = (b) => (open() ? S.history.course.holes.find((x) => String(x.n) === b && x.k) : undefined), noteKey = (x) => `${S.history.course.name} ${x.n}`;
let spot = null;
const fo = (t) => C.focus(S.history).map((f) => `<li><span><b>${esc(t.stat[f.id])}</b><small>${t.goalW}: ${esc(t.goalS[f.id](num(f.goal, digits[f.id] ?? 0)))}</small><small>${f.drills.map(drill).filter((d) => d && d.state !== 2).map((d) => `<button class="link" type="button" data-go="drill-${esc(d.id)}">${esc(C.tr(d.name, L))}</button>`).join('')}</small></span></li>`).join('');

const paste = (t) => `<button class="cta" type="button" data-a="paste">${t.paBtn}</button><textarea id="planText" rows="2" placeholder="${t.paHere}" aria-label="${t.paHere}" autocomplete="off" autocapitalize="off" spellcheck="false" style="margin-top:12px"></textarea><label class="link" for="planFile" style="display:inline-block;padding:10px 0">${t.paFile}</label><input id="planFile" type="file" aria-label="${t.paFile}">`;
const V = {
  today(t) {
    // Nothing loaded yet: this is the one thing to do. In a browser tab the install note comes first.
    const note = say ? `<p class="say" role="status" style="margin-top:14px">${esc(say)}</p>` : '';
    if (standalone() && !S.history && !Object.values(S.days).some((d) => d.title)) return `<section><div class="hero"><h1>${t.paT}</h1><p style="color:#cfe3d8;margin:0">${t.paSub}</p></div>${note}<div style="margin-top:16px">${paste(t)}</div><div><button class="link" type="button" data-go="library">${t.paSkip}</button></div></section>`;
    const p = plan(day), l = listed(day), sg = idea(), ev = C.nextEvent(S.history, day), co = course(day), ok = l.filter((i) => fin(day, i));
    return `<section><div class="hero"><div class="nav2"><button type="button" data-a="shift" data-n="-1" aria-label="${esc(short(C.shift(day, -1)))}">‹</button><span>${esc(t.day(C.toDate(day)))}</span><button type="button" data-a="shift" data-n="1" aria-label="${esc(short(C.shift(day, 1)))}">›</button></div>
    <h1>${esc(p.title || t.free)}</h1>${ev && C.daysTo(day, ev.from) <= 30 && C.daysTo(day, ev.from) > 0 ? `<p style="color:#cfe3d8;margin:0 0 12px">${esc(t.evIn(ev.name, C.daysTo(day, ev.from)))}</p>` : ''}${l.length ? `<div class="figs">${fig(mins(l), t.mins)}${fig(l.length, t.blocks)}${fig(ok.length, t.doneN)}</div>` : ''}
    <button class="cta" type="button" ${l.length ? 'data-a="start"' : sg.length ? 'data-a="use"' : 'data-go="library"'}>${!l.length ? (sg.length ? t.sgUse : t.pick) : ok.length === l.length ? t.done : l.some((i) => C.current(S, day, i)?.shots.length) || ok.length ? t.cont : t.start}</button></div>
    ${note}${!standalone() ? `<p class="warn">${t.install}</p>` : stale() ? `<p class="warn">${t.remind} <button class="link" type="button" data-go="data">${t.remindB}</button></p>` : ''}
    ${p.note ? `<p style="margin-top:16px">${esc(p.note)}</p>` : ''}
    ${co === 'yes' ? `<div><button class="link" type="button" data-go="course">${esc((S.history.course.holes.some((x) => x.k) ? t.bkL : t.coL)(S.history.course.name))} ›</button></div>` : co ? `<p class="warn">${t.coNo}</p>` : ''}
    ${l.length ? `<h2>${t.session}</h2><p class="soft">${t.state(ok.length, l.length)}</p><ul class="list">${l.map((i) => { const d = drill(i), r = C.current(S, day, i), h = C.history(S, i).map((x) => x.score), good = !r?.done || r.score === null || C.meets(r);
      return `<li><button class="item" type="button" data-go="drill-${esc(i)}"><span class="dot ${r?.done ? (good ? 'ok' : 'no') : ''}">${r?.done ? (good ? '✓' : '✗') : ''}</span><span><b>${esc(C.tr(d.name, L))}</b><small>${d.min} ${t.min} · ${esc(goal(d) || t.area[d.area])}</small></span><span class="r">${r?.done && r.score !== null ? `${r.score}<small>${C.hasTarget(r) ? `${t.target.toLowerCase()} ${r.target}` : ''}</small>` : `<small>${h.length ? `${t.best} ${C.best(d.low, h)}` : ''}</small>`}</span></button></li>`; }).join('')}</ul>` : sg.length ? `<h2>${t.sgT}</h2><p class="soft">${t.sgWhy[C.phase(S.history, day)]}</p><ul class="why">${sg.map((i) => { const d = drill(i); return `<li><span><b>${esc(C.tr(d.name, L))}</b><small>${esc(goal(d))}</small></span><span>${d.min} ${t.min}</span></li>`; }).join('')}</ul><div><button class="link" type="button" data-go="library">${t.pick}</button></div>` : `<p style="margin-top:20px">${t.none}</p>`}
    ${p.tasks.length ? `<h2>${t.tasks}</h2><ul class="tasks">${p.tasks.map((k, i) => `<li><b style="font-weight:600">${esc(k.text)}</b>${k.fields.length ? `<div class="fields">${k.fields.map((f) => `<label ${f ? '' : 'class="wide"'}>${esc(f)}<input id="f-${i}-${esc(f)}" data-task="${i}" data-f="${esc(f)}" value="${esc(k.values[f])}" ${f ? '' : `class="wide" aria-label="${esc(k.text)}"`} autocomplete="off"></label>`).join('')}</div>` : ''}</li>`).join('')}</ul>` : ''}
    <h2><label for="keep">${t.keep}</label></h2><div><textarea id="keep">${esc(p.keep)}</textarea></div></section>`;
  },
  week(t) {
    const ahead = (S.history?.events ?? []).filter((e) => e.to >= today() && e.status !== 'camp').sort((a, b) => (a.from < b.from ? -1 : 1)), up = all ? ahead : ahead.slice(0, 8), ks = [...Array(7)].map((_, i) => C.shift(week, i - 2)), week7 = ks.flatMap(listed), dn = ks.flatMap((k) => listed(k).filter((i) => fin(k, i)));
    return `<section><div class="hero"><h1>${t.week}</h1><div class="figs">${fig(mins(week7), t.mins)}${fig(mins(dn), `${t.min} ${t.doneN}`)}${fig(ks.filter((k) => listed(k).some((i) => fin(k, i))).length, t.sessions)}</div></div><ul style="margin-top:10px">${ks.map((k) => { const l = listed(k), m = mins(l.filter((i) => fin(k, i))), d = C.toDate(k);
      return `<li><button type="button" class="day ${k === today() ? 't' : ''}" style="${k === today() ? 'width:calc(100% + 36px)' : ''}" data-a="open" data-k="${k}"><time>${d.toLocaleDateString(t.loc, { weekday: 'short' })}<small>${d.toLocaleDateString(t.loc, { day: 'numeric', month: 'short' })}</small></time><span><b style="font-weight:600">${esc(plan(k).title || evs(k).map((e) => e.name).join(', '))}</b><small>${l.map((i) => esc(C.tr(drill(i).name, L))).join(', ')}</small></span><em>${l.length ? `${m ? `<span class="up">${m}</span> / ` : ''}${mins(l)} ${t.min}` : ''}</em></button></li>`; }).join('')}</ul>
      <p style="display:flex;justify-content:space-between;margin-top:8px"><button class="link" type="button" data-a="week" data-n="-7">‹ ${t.prev}</button><button class="link" type="button" data-a="week" data-n="7">${t.nextW} ›</button></p>
      ${up.length ? `<h2>${t.evT}</h2><p class="soft">${t.evSub}</p><ul class="why">${up.map((e) => `<li><span>${e.status === 'in' ? `<b style="white-space:normal">${esc(e.name)}</b>` : esc(e.name)}<small>${esc([e.venue, t.evS[e.status]].filter(Boolean).join(' · '))}</small></span><span style="white-space:nowrap;flex-shrink:0">${date(e.from, { day: 'numeric', month: 'short' })}</span></li>`).join('')}</ul>${all || ahead.length <= 8 ? '' : `<button class="more" type="button" data-a="all">${t.evAll(ahead.length)}</button>`}` : ''}</section>`;
  },
  library(t) {
    const F = new Set(C.focus(S.history).flatMap((f) => f.drills));
    return `<section><div class="hero"><h1>${t.lT(LIB.filter((d) => d.state !== 2 && d.owner === 'tourforge').length)}</h1><button class="cta" type="button" data-go="edit-new">${t.lNew}</button></div><div id="lList">${Object.keys(t.area).map((a) => { const l = LIB.filter((d) => d.area === a);
      return l.length ? `<h2>${t.area[a]}</h2><ul class="list">${l.map((d) => `<li><button class="item" type="button" data-go="drill-${esc(d.id)}" style="grid-template-columns:1fr auto${d.state === 2 ? ';opacity:.6' : ''}"><span><b>${esc(C.tr(d.name, L))}</b><small>${d.min} ${t.min}${goal(d) ? ` · ${esc(goal(d))}` : ''}</small></span><span class="r"><small>${d.state ? t.states[d.state].split(' ')[0] : d.edited ? t.changed : d.trial ? t.newTag : F.has(d.id) ? t.focusTag : ''}</small></span></button></li>`).join('')}</ul>` : ''; }).join('')}</div></section>`;
  },
  progress(t) {
    const mine = S.history ? `<div><button class="cta" type="button" data-go="rounds">${t.rndL}</button></div>` : '', P = LIB.map((d) => ({ d, h: C.history(S, d.id) })).filter((x) => x.h.length);
    if (!P.length) return `<section><div class="hero"><h1>${t.pNone}</h1></div><p style="margin-top:20px">${t.pNoneSub}</p>${mine}</section>`;
    return `<section><div class="hero"><h1>${t.pT(P.filter((x) => C.hasTarget(x.h.at(-1)) && C.meets(x.h.at(-1))).length, P.filter((x) => C.hasTarget(x.h.at(-1))).length)}</h1></div><p class="soft" style="margin-top:16px">${t.pSub}</p><ul class="bm">${P.map(({ d, h }) => { const a = h.map((r) => r.score), n = h.at(-1), w = 300, has = C.hasTarget(n), lo = Math.min(...a, ...(has ? [n.target] : [])), hi = Math.max(...a, ...(has ? [n.target] : [])), Y = (v) => { const k = (v - lo) / (hi - lo || 1); return 8 + (d.low ? k : 1 - k) * 42; }, X = (i) => (a.length === 1 ? w / 2 : 6 + (i * (w - 12)) / (a.length - 1));
      return `<li><div class="row"><button class="link" type="button" style="text-align:left" data-go="drill-${esc(d.id)}">${esc(C.tr(d.name, L))} ›</button><em class="${has ? (C.meets(n) ? 'up' : 'down') : ''}">${has ? (C.meets(n) ? t.onT : t.offT) : t.noT}</em></div><svg class="spark" viewBox="0 0 ${w} 58" preserveAspectRatio="none" role="img" aria-label="${a.join(', ')}">${has ? `<line x1="0" x2="${w}" y1="${Y(n.target)}" y2="${Y(n.target)}" stroke="var(--flag)" stroke-width="2" stroke-dasharray="6 5" vector-effect="non-scaling-stroke"/>` : ''}${a.length === 1 ? `<line x1="${w / 2 - 4}" x2="${w / 2 + 4}" y1="${Y(a[0])}" y2="${Y(a[0])}" stroke="var(--green)" stroke-width="7" vector-effect="non-scaling-stroke"/>` : `<polyline points="${a.map((v, i) => `${X(i)},${Y(v)}`).join(' ')}" fill="none" stroke="var(--green)" stroke-width="2.5" vector-effect="non-scaling-stroke"/>`}</svg><div class="vals"><span>${t.last} ${n.score} · ${t.best} ${C.best(d.low, a)}${d.low ? ` · ${t.lower}` : ''}</span><span>${has ? `${t.target.toLowerCase()} ${n.target}` : ''}</span></div></li>`; }).join('')}</ul>${mine}</section>`;
  },
  rounds(t) {
    const h = S.history, f = h.form, w = 300, lo = Math.min(...f.map((x) => x.v)), hi = Math.max(...f.map((x) => x.v)), X = (i) => 6 + (i * (w - 12)) / Math.max(1, f.length - 1), Y = (v) => 8 + (1 - (v - lo) / (hi - lo || 1)) * 62;
    const R = all ? h.rounds : h.rounds.slice(0, 8), F = fo(t), pc = (x) => (['score', 'threeputts', 'distance'].includes(x.id) ? '' : '%'), sh = (x, v) => num(v, x.id === 'score' ? 2 : 1) + pc(x);
    return `<section><div class="hero"><h1>${t.rndT(h.season)}</h1><div class="figs">${fig(num(h.average.score, 2), t.avg)}${fig(h.average.rounds, t.rnds)}${f.length ? fig(plus(f.at(-1).v), t.formN) : ''}</div>${h.rounds[0]?.date ? `<p style="color:#cfe3d8;margin:12px 0 0">${t.upTo(date(h.rounds[0].date))}</p>` : ''}</div>
    ${F ? `<h2>${t.foT}</h2><p class="soft">${t.foSub}</p><ul class="why">${F}</ul>` : ''}
    ${f.length > 1 ? `<h2>${t.formT}</h2><p class="soft">${t.formSub}</p><div><svg viewBox="0 0 ${w} 78" preserveAspectRatio="none" style="height:110px" role="img" aria-label="${esc(f.map((x) => `${date(x.date, { day: 'numeric', month: 'short' })} ${plus(x.v)}`).join(', '))}"><polyline points="${f.map((x, i) => `${X(i)},${Y(x.v)}`).join(' ')}" fill="none" stroke="var(--green)" stroke-width="2.5" vector-effect="non-scaling-stroke"/></svg><div class="vals"><span>${date(f[0].date, { day: 'numeric', month: 'short' })} ${plus(f[0].v)}</span><span>${date(f.at(-1).date, { day: 'numeric', month: 'short' })} ${plus(f.at(-1).v)}</span></div></div>` : ''}
    ${h.rank ? `<h2>${t.rkT}</h2><p class="soft">${t.asOf(date(h.rank.asOf))}</p><ul class="why"><li><span>${t.world}</span><b>${num(h.rank.world)}</b></li><li><span>${t.nat}</span><b>${num(h.rank.national)}</b></li>${h.rank.lists.map((l) => `<li><span>${esc(l.label)}</span><b>${l.place ? t.inL(l.place, l.places) : t.outL(num(l.sum - l.limit))}</b></li>`).join('')}</ul>` : ''}
    <h2>${t.rlT}</h2><p class="soft">${t.against}</p><ul class="rounds">${R.map((r) => `<li><span>${esc(r.event)}<small>${r.date ? date(r.date, { day: 'numeric', month: 'short' }) : t.noDate} · ${esc(r.venue)}${r.other === undefined ? '' : `<br><em class="down">${t.chk(r.other)}</em>`}</small></span><b>${r.score}</b><i>${plus(r.against)}</i></li>`).join('')}</ul>${all || h.rounds.length <= 8 ? '' : `<button class="more" type="button" data-a="all">${t.rlAll(h.rounds.length)}</button>`}
    ${h.seasons.length ? `<h2>${t.syT}</h2><ul class="why">${h.seasons.map((y) => `<li><span>${y.year}<small>${y.rounds} ${t.rnds}</small></span><b>${num(y.score, 1)}</b></li>`).join('')}</ul>` : ''}
    ${h.clubs.length ? `<h2>${t.clT}</h2><p class="soft">${t.clSub(h.clubs.reduce((a, c) => a + c.shots, 0))}</p><ul class="why">${h.clubs.map((c) => `<li><b>${esc(c.club)}</b><span>${t.clS(num(c.yards), c.fairways, c.shots)}</span></li>`).join('')}</ul>` : ''}
    ${h.stats.length ? `<details><summary>${t.cmpT}</summary><p class="soft">${t.cmpSub(date(h.benchRead))} ${h.stats.some((x) => x.other !== undefined) ? t.cmp2 : ''}</p><ul class="why">${h.stats.map((x) => `<li><span>${esc(t.stat[x.id] ?? x.id)}<small>${x.rounds} ${t.rnds}</small></span><span style="text-align:right"><b>${[x.value, x.other].filter((v) => v !== undefined).sort((a, b) => a - b).map((v) => sh(x, v)).join(` ${t.to} `)}</b><small>LPGA ${sh(x, x.bench)}</small></span></li>`).join('')}</ul></details>` : ''}</section>`;
  },
  course(t) {
    const c = S.history.course;
    return `<section><div><button class="link" type="button" data-go="today">‹ ${t.back}</button></div><h1 style="font-size:32px;line-height:1.08;font-weight:800;margin:0 0 4px">${esc(c.name)}</h1><p class="soft">${t.coSub}</p><ul class="bm">${c.holes.map((x) => x.k ? `<li style="padding:0"><button class="item" type="button" data-go="hole-${Number(x.n)}" style="grid-template-columns:1fr auto"><span><b>${t.hole} ${Number(x.n)}</b><small>${t.par} ${Number(x.par)} · ${t.si} ${Number(x.si)}${S.book?.[noteKey(x)]?.text ? ` · ${t.bkMine}` : ''}</small></span><span class="r">${Number(x.m)} m</span></button></li>` : `<li><div class="row"><b>${t.hole} ${x.n}</b><em>${x.m} m</em></div><p class="soft" style="margin:0 0 4px">${t.par} ${x.par} · ${t.si} ${x.si}${x.g ? ` · ${t.coFCB} ${x.g.map(Number).join(', ')}` : ''}</p>${esc(C.tr(x.t, L) ?? x.t.en)}</li>`).join('')}</ul></section>`;
  },
  hole(t, id) {
    const x = holeOf(id), k = x.k, tx = (o) => esc(C.tr(o, L)), N = S.history.course.holes.length, club = (v) => esc(t.bkClub[v] ?? v.replace('Hybrid', t.bkClub.Hybrid)).replaceAll('/', '/<wbr>'), nav = (d) => (x.n + d < 1 || x.n + d > N ? '<span></span>' : `<button class="link" type="button" data-go="hole-${x.n + d}" style="padding:0">${d < 0 ? '‹ ' : ''}${t.hole} ${x.n + d}${d > 0 ? ' ›' : ''}</button>`);
    const head = { tee: [t.bkTee, t.bkRuns, t.bkLeft], shot: [t.bkShot, t.bkRuns, t.bkLeft], flag: [t.bkFlag, t.bkPlays] }[k.kind], flag = k.kind === 'flag';
    return `<section><div><button class="link" type="button" data-go="course">‹ ${t.back}</button></div><h1 style="font-size:32px;line-height:1.08;font-weight:800;margin:0 0 4px">${t.hole} ${x.n}</h1><p class="soft">${t.par} ${Number(x.par)} · ${t.si} ${Number(x.si)} · ${Number(x.m)} m</p>
    <div>${B.map(k, esc(`${t.hole} ${x.n}: ${C.tr(x.t, L)}`), spot)}<p class="read" role="status" id="hread">${spot ? t.bkAt(...B.measure(k.map, spot)) : `${t.bkTap}${flag ? '' : ` ${t.bkDot}`}`}</p></div>
    <div class="figs three">${[['bkF', x.g[0]], ['bkC', x.g[1]], ['bkB', x.g[2]]].map(([w, v]) => `<div><strong>${Number(v)}</strong>${t[w]}</div>`).join('')}</div><p class="soft">${t.bkGreen(k.d, k.w)} ${k.up ? (k.up > 0 ? t.bkUp(k.up) : t.bkDown(-k.up)) : t.bkFlat}</p><p style="font-size:17px">${tx(x.t)}</p>
    ${k.z.length ? `<h2>${t.bkHaz}</h2><div><table class="bk"><tr><th></th><th>${t.bkReach}</th><th>${t.bkClear}</th></tr>${k.z.map((z) => `<tr><td>${z[3] === 'water' ? '<i class="wa"></i>' : '<i class="sa"></i>'}${tx(z[0])}</td><td>${z[1] || t.bkFrom}</td><td>${z[2]}</td></tr>`).join('')}</table></div>` : ''}
    <h2>${t.bkClubs}</h2><p class="soft">${t.bkClubsSub}</p><div><table class="bk"><tr>${head.map((h) => `<th>${h}</th>`).join('')}<th>${t.bkCalm}</th><th>N 15</th><th>SW 20</th></tr>${k.rows.map((r) => `<tr><td>${tx(r[0])}</td><td>${r[1]}</td>${flag ? '' : `<td>${club(r[2] === null ? '' : String(r[2]))}</td>`}<td><b>${club(r[3])}</b></td><td>${club(r[4])}</td><td>${club(r[5])}</td></tr>`).join('')}</table></div><p class="soft" style="margin-top:8px">${t.bkWind(tx(k.wind[0]), tx(k.wind[1]))}</p>
    <h2>${t.bkAsk}</h2><div><label for="bkNote" style="display:block;margin:4px 0 6px">${tx(k.q)}</label><textarea id="bkNote" rows="3" maxlength="600">${esc(S.book?.[noteKey(x)]?.text ?? '')}</textarea></div><div class="row">${nav(-1)}${nav(1)}</div><p class="soft">${t.bkSrc}</p></section>`;
  },
  data(t) {
    const b = (id, h, s, x) => `<h2>${h}</h2><p class="soft">${s}</p><div>${x}</div>`;
    return `<section><div class="hero"><h1>${t.dT}</h1><p style="color:#cfe3d8;margin:0">${t.dSub}</p></div><p class="say" role="status" style="margin-top:14px">${esc(say)}</p>
    ${b('b', `${t.lastB}: ${S.backupAt ? new Date(S.backupAt).toLocaleDateString(t.loc, { day: 'numeric', month: 'long' }) : t.never}`, t.bSub, `<button class="cta" type="button" data-a="backup">${t.bSave}</button>`)}
    ${b('c', t.cT, t.cSub, `<button class="cta" type="button" data-a="coach">${t.cBtn}</button>`)}
    ${b('p', t.paT, t.paSub, paste(t))}
    ${b('r', t.rT, t.rSub, `<input id="backFile" type="file" aria-label="${t.rT}">`)}
    ${b('x', t.xT, t.xSub, `<button class="link danger" type="button" data-a="wipe">${sure ? t.xSure : t.xBtn}</button>`)}<p class="soft" style="margin-top:28px">${t.ver} ${VERSION} (${BUILD.slice(0, 6)})</p></section>`;
  },
  drill(t, id) {
    const d = drill(id), r = C.current(S, day, id), q = C.entries(r, d), v = r?.shots ?? [], l = listed(day), nx = l[l.indexOf(id) + 1], tx = (o) => C.tr(o, L);
    const after = nx ? `<button class="cta" type="button" data-go="drill-${esc(nx)}">${t.next}</button>` : `<button class="cta" type="button" data-go="today">${t.finish}</button>`;
    const balls = !q || q.num ? '' : `<div class="balls">${v.map((x) => `<i class="${right(q, x) ? 'y' : 'n'}">${mark(q, r, x)}</i>`).join('')}${q.stations ? '<i></i>'.repeat(Math.max(0, C.size(q) - v.length)) : ''}</div>`;
    const un = `<button class="link" type="button" data-a="undo">${t.undo}</button>`, more = `<button class="link" type="button" data-a="again">${t.again}</button>`; let h;
    if (r?.done) {
      const old = C.history(S, id).filter((x) => x.id !== r.id).map((x) => x.score), nb = r.score !== null && old.length && (d.low ? r.score < C.best(1, old) : r.score > C.best(0, old));
      h = r.score === null ? `<div class="result"><strong>✓</strong>${t.marked}</div>${after}${un}` : `<div class="result"><strong>${r.score}</strong>${C.hasTarget(r) ? `<b class="${C.meets(r) ? 'up' : 'down'}">${C.meets(r) ? t.hit : t.miss}</b> · ${t.target.toLowerCase()} ${r.target}` : t.noT}${nb ? `<br><b>${t.newBest}</b>` : old.length ? `<br><span class="soft">${t.best} ${C.best(d.low, old)}</span>` : ''}${balls}</div>${after}${un}${more}`;
    } else if (!q) h = `<button class="cta" type="button" data-a="mark">${t.mark}</button>`;
    else if (q.num) h = `<form id="nForm"><label for="nScore">${esc(tx(q.ask) ?? t.total)}</label><input id="nScore" type="number" ${q.min < 0 ? '' : 'inputmode="numeric"'} min="${q.min ?? 0}" max="${q.num}" step="1" required><button class="cta">${t.saveScore}</button></form>`;
    else {
      const at = q.stations ? (q.hole ? `${q.ball ? t.ball[0].toUpperCase() + t.ball.slice(1) : t.hole} ${v.length + 1}` : tx(q.stations[Math.floor(v.length / q.each)])) : `${C.streak(v)} ${t.of} ${q.streak} ${t.row}`, sub = q.stations ? (q.hole || q.each === 1 ? '' : `${t.ball} ${(v.length % q.each) + 1} ${t.of} ${q.each}`) : `${t.ball} ${v.length + 1}`;
      h = `<p class="now" aria-live="polite">${esc(at)}</p><p class="soft">${sub || '&nbsp;'}</p><div class="pad">${q.opts.map((o) => `<button type="button" data-a="shot" data-v="${o.v}">${esc(C.tr(o, L))}</button>`).join('')}</div>${balls}${v.length ? un : ''}`;
    }
    const s = short(day), on = plan(day).drills.includes(id), H = C.attempts(S, id), now1 = r && (r.done || v.length) ? `<button class="link" type="button" data-go="result-${esc(r.id)}">${t.fxL}</button>` : '';
    const mine = H.length ? `<h2>${t.fxAll}</h2><p class="soft">${t.fxAllSub}</p><ul class="list">${(all ? H : H.slice(0, 5)).map((x) => `<li><button class="item" type="button" style="grid-template-columns:1fr auto" data-go="result-${esc(x.id)}"><span><b>${esc(short(x.date))}</b><small>${!x.done ? t.fxOpen : x.score !== null && C.hasTarget(x) ? `${C.meets(x) ? t.hit : t.miss} · ${t.target.toLowerCase()} ${x.target}` : ''}</small></span><span class="r">${!x.done ? '–' : x.score ?? '✓'} <span class="soft" aria-hidden="true">›</span></span></button></li>`).join('')}</ul>${all || H.length <= 5 ? '' : `<button class="more" type="button" data-a="all">${t.fxMore(H.length)}</button>`}` : '';
    return `<section><div><button class="link" type="button" data-go="${from}">‹ ${t.back}</button></div><h1 style="font-size:32px;line-height:1.08;font-weight:800;margin:0 0 4px">${esc(C.tr(d.name, L))}</h1><p class="soft">${esc(s)} · ${d.min} ${t.min}${goal(d) ? ` · ${t.target.toLowerCase()}: ${esc(goal(d))}` : ''}</p>${undone(t)}<div>${h}${now1}</div>${r?.done ? mine : ''}<h2>${t.how}</h2><div><ol>${C.tr(d.how, L).map((x) => `<li>${esc(x)}</li>`).join('')}</ol><div class="coach">${d.state === 1 ? t.ok : t.own[d.owner] ?? t.own.tourforge}</div>
    <p style="margin:10px 0 0"><button class="link" type="button" data-a="plan-day">${esc(on ? t.drop(s) : t.add(s))}</button><button class="link" type="button" data-go="edit-${esc(id)}">${t.edit}</button></p></div>${r?.done ? '' : mine}</section>`;
  },
  // One result, of any day: change any ball, or the score, or delete it.
  result(t, id) {
    const r = byId(id), d = drill(r.drill), q = d ? C.entries({ ...r, done: false }, d) : r.seq, v = r.shots, tx = (o) => C.tr(o, L), i = pick ?? (r.done ? null : v.length);
    const head = r.done ? `<div class="result"><strong>${r.score ?? '✓'}</strong>${r.score === null ? t.marked : C.hasTarget(r) ? `<b class="${C.meets(r) ? 'up' : 'down'}">${C.meets(r) ? t.hit : t.miss}</b> · ${t.target.toLowerCase()} ${r.target}` : t.noT}</div>` : `<div class="result"><b>${t.fxOpen}</b><br><span class="soft">${t.fxOpenSub}</span></div>`;
    const pad = (k) => `<p class="now" style="font-size:24px" aria-live="polite">${esc(where(t, q, k)).replace(/^./, (c) => c.toUpperCase())}</p><p class="soft">${k < v.length ? t.fxWas(esc(tx(q.opts.find((o) => o.v === v[k])) ?? v[k])) : t.fxNext}</p><div class="pad">${q.opts.map((o) => `<button type="button" data-a="fix" data-i="${k}" data-v="${o.v}">${esc(C.tr(o, L))}</button>`).join('')}</div>${k < v.length ? `<button class="link danger" type="button" data-a="fix" data-i="${k}">${t.fxOut}</button>` : ''}`;
    const body = !q ? '' : q.num ? `<form id="rForm"><label for="rScore">${esc(tx(q.ask) ?? t.total)}</label><input id="rScore" type="number" ${q.min < 0 ? '' : 'inputmode="numeric"'} min="${q.min ?? 0}" max="${q.num}" step="1" required value="${v[0] ?? ''}"><button class="cta">${t.fxSave}</button></form>`
      : `<h2>${t.fxT}</h2><p class="soft">${t.fxSub}</p><div class="balls tap">${v.map((x, k) => `<button type="button" data-a="pick" data-i="${k}" class="${right(q, x) ? 'y' : 'n'}" aria-pressed="${k === pick}" aria-label="${esc(`${where(t, q, k)}: ${tx(q.opts.find((o) => o.v === x)) ?? x}`)}">${mark(q, { ...r, done: false }, x)}</button>`).join('')}</div>${i === null ? '' : pad(i)}`;
    return `<section><div><button class="link" type="button" data-go="drill-${esc(r.drill)}">‹ ${t.back}</button></div><h1 style="font-size:32px;line-height:1.08;font-weight:800;margin:0 0 4px">${esc(tx(r.name))}</h1><p class="soft">${esc(short(r.date))}</p><p class="say" role="status">${esc(say)}</p><div>${head}${body}<button class="link danger" type="button" data-a="erase" style="display:block;margin-top:22px">${t.fxDel}</button></div></section>`;
  },
  edit(t, id) {
    const d = id === 'new' ? null : drill(id), n = !d || d.own;
    return `<section><div><button class="link" type="button" data-go="${d ? `drill-${esc(id)}` : 'library'}">‹ ${t.back}</button></div><h1 style="font-size:32px;line-height:1.08;font-weight:800;margin:0 0 4px">${d ? t.eEdit : t.eNew}</h1><p class="soft">${t.eSub}</p><form id="eForm">
    <label for="fName">${t.fName}</label><input id="fName" required maxlength="60" value="${esc(C.tr(d?.name, L))}"><div class="two"><div><label for="fArea">${t.fArea}</label><select id="fArea">${Object.entries(t.area).map(([k, v]) => `<option value="${k}" ${k === (d?.area ?? 'putting') ? 'selected' : ''}>${v}</option>`).join('')}</select></div><div><label for="fMin">${t.fMin}</label><input id="fMin" type="number" inputmode="numeric" min="1" max="240" required value="${d?.min ?? 15}"></div></div>
    ${!d || d.seq ? `<div class="two"><div><label for="fTarget">${t.target}</label><input id="fTarget" type="number" inputmode="numeric" min="${Math.min(0, d?.seq.min ?? 0)}" max="${Math.max(200, d?.seq.num ?? 0)}" ${d && !C.hasTarget(d) ? '' : 'required'} value="${d ? d.target ?? '' : 6}"></div>${n ? `<div><label for="fOf">${t.fOf}</label><input id="fOf" type="number" inputmode="numeric" min="1" max="200" required value="${d?.seq.num ?? 10}"></div>` : ''}</div>` : ''}
    <label for="fHow">${t.fHow}</label><textarea id="fHow" rows="6" required>${esc(C.tr(d?.how, L)?.join('\n'))}</textarea><label for="fState">${t.fState}</label><select id="fState">${t.states.map((x, i) => `<option value="${i}" ${i === (d?.state ?? 0) ? 'selected' : ''}>${x}</option>`).join('')}</select><button class="cta">${t.save}</button>${d && (d.own || d.edited) ? `<button class="link" type="button" data-a="reset">${d.own ? t.del : t.reset}</button>` : ''}</form></section>`;
  },
};
const ICON = { today: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/>', week: '<path d="M4 6h16v14H4zM4 11h16M8 3v4M16 3v4"/>', library: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>', progress: '<path d="M7 21V3l11 4.5L7 12M4 21h7"/>', data: '<path d="M12 3v12M7 10l5 5 5-5M4 20h16"/>' };
function route() { const h = location.hash.slice(1), i = h.indexOf('-'), a = i < 0 ? h : h.slice(0, i), b = h.slice(i + 1); if (a === 'drill' && drill(b)) return ['drill', b]; if (a === 'edit' && (b === 'new' || drill(b))) return ['edit', b]; if (a === 'result' && byId(b)) return ['result', b]; if (a === 'hole' && holeOf(b)) return ['hole', b]; return [h in ICON || (h === 'rounds' && S.history) || (h === 'course' && open()) ? h : 'today']; }
function draw() {
  LIB = C.library(DRILLS, S.drills); const t = W[L], [v, id] = route(); if (['today', 'library', 'progress', 'rounds'].includes(v)) from = v;
  document.documentElement.lang = L; $('lang').innerHTML = flags(L); main.innerHTML = V[v](t, id);
  $('tabs').innerHTML = Object.keys(ICON).map((k) => `<button type="button" data-go="${k}" ${k === (v in ICON ? v : v === 'course' || v === 'hole' ? 'today' : from === 'rounds' ? 'progress' : from) ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>${t.tabs[k]}</button>`).join('');
}
let bring = null;
const go = (h) => { if (location.hash === '#' + h) { draw(); scrollTo(0, 0); } else location.hash = h; };
addEventListener('hashchange', () => { say = next; next = ''; sure = all = typed = false; pick = spot = null; gone = bring; bring = null; draw(); scrollTo(0, 0); });
$('lang').onclick = (e) => { const l = e.target.closest('[data-lang]')?.dataset.lang; if (!l || l === L) return; L = l; try { localStorage.setItem(KEY + '-lang', L); } catch {} draw(); };
let seen = today(); document.addEventListener('visibilitychange', () => { const k = today(); if (!document.hidden && k !== seen) { if (day === seen) day = k; if (week === seen) week = k; seen = k; draw(); } });

const shown = (s) => { say = s; draw(); scrollTo(0, 0); };
async function backup() {
  const at = now(), name = `tourforge-backup-${today()}.json`, body = JSON.stringify({ ...S, backupAt: at }, null, 1), f = new File([body], name, { type: 'application/json' });
  if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); } catch (e) { if (e.name === 'AbortError') return; download(f); } } else download(f);
  S.backupAt = at; save(); shown(W[L].saved);
}
function download(f) { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
async function coach() {
  const text = C.summary(S, C.shift(today(), -6), today(), L, W[L]); if (!text) return shown(W[L].cNone);
  if (navigator.share) { try { await navigator.share({ text }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(text); shown(W[L].copied); } catch { $('planText').value = text; $('planText').select(); }
}
function attempt(f, ok) { try { f(); save(); shown(ok()); } catch (e) { shown(W[L].err[e.message] ?? W[L].err.file); } }
function load(text) {
  try {
    const r = C.loadAny(S, unpack(text), now()), t = W[L]; S = r.s; save();
    const msg = r.backup ? t.restored : [r.days && t.loaded(r.days), r.rounds && t.loadedH(r.rounds), !r.backup && S.history?.course?.holes.some((x) => x.k) && t.bkIn].filter(Boolean).join(' ');
    // Show the result straight away: today, or the first day of a plan that starts later.
    day = today(); if (!plan(day).title) day = Object.keys(S.days).filter((k) => k > day && S.days[k].title).sort()[0] ?? day;
    if (route()[0] === 'today') shown(msg); else { next = msg; go('today'); }
  } catch (e) { const x = $('planText'); if (x) x.value = ''; shown(W[L].err[e.message] ?? W[L].err.none); }
}
async function pasteIn() {
  const typedIn = $('planText').value.trim(); if (typedIn) return load(typedIn);
  let text; try { text = await navigator.clipboard.readText(); } catch { shown(W[L].paNo); $('planText').focus(); return; }
  load(text);
}
const cur = () => { const [v, id] = route(); return v === 'drill' || v === 'edit' ? id : null; };
const A = {
  all: () => { all = true; draw(); }, use: () => { change(day, { drills: idea() }); draw(); scrollTo(0, 0); },
  shift: (b) => { day = C.shift(day, +b.n); draw(); }, week: (b) => { week = C.shift(week, +b.n); draw(); }, open: (b) => { day = b.k; go('today'); },
  start: () => { const i = listed(day).find((x) => !fin(day, x)); if (i) go('drill-' + i); },
  shot: (b) => entry(+b.v), mark: () => entry(1),
  undo: () => { put(C.undo(C.current(S, day, cur()), now())); draw(); },
  pick: (b) => { pick = pick === +b.i ? null : +b.i; say = ''; draw(); },
  fix: (b) => { correct(C.fix, +b.i, b.v === undefined ? undefined : +b.v); },
  erase: () => { const r = byId(route()[1]); bring = r; day = r.date; put(C.erase(r, now())); go('drill-' + r.drill); },
  bring: () => { const r = gone; gone = null; put({ ...r, at: now() }); draw(); },
  again: () => { put(C.start(drill(cur()), day, uid(), now())); draw(); },
  'plan-day': () => { const id = cur(), d = plan(day).drills; change(day, { drills: d.includes(id) ? d.filter((x) => x !== id) : [...d, id] }); draw(); },
  reset: () => { const id = cur(), own = drill(id).own; if (own) S.drills[id] = { ...S.drills[id], removed: true, at: now() }; else { delete S.drills[id]; } save(); go(own ? 'library' : 'drill-' + id); },
  backup, coach, paste: pasteIn,
  wipe: () => { if (!sure) { sure = true; const b = main.querySelector('[data-a=wipe]'); b.textContent = W[L].xSure; return; } sure = false; S = C.empty(); try { for (const k of Object.keys(localStorage)) if (k.startsWith(KEY) && k !== KEY + '-lang') localStorage.removeItem(k); } catch {} day = week = today(); shown(W[L].xDone); },
};
function correct(f, i, v) {
  const r = byId(route()[1]), next1 = i === r.shots.length;
  put(next1 ? C.enter(r, v, now()) : f(r, i, v, now())); pick = null; typed = false; say = W[L].fxDone; draw();
}
function entry(v) { gone = null; const id = cur(), d = drill(id); put(C.enter(C.current(S, day, id) ?? C.start(d, day, uid(), now()), v, now())); draw(); }
document.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.go) go(b.dataset.go); else if (b.dataset.a) A[b.dataset.a](b.dataset); });
main.addEventListener('paste', (e) => { if (e.target.id !== 'planText') return; const text = e.clipboardData?.getData('text/plain'); if (text) { e.preventDefault(); load(text); } });
main.addEventListener('input', (e) => { const x = e.target; typed ||= x.id === 'nScore' || x.id === 'rScore'; if (x.id === 'keep') change(day, { keep: x.value }); else if (x.id === 'bkNote') { const h = holeOf(route()[1]); if (h) { S.book = { ...S.book, [noteKey(h)]: { text: x.value, at: now() } }; save(); } } else if (x.dataset.task) { const ts = structuredClone(plan(day).tasks); ts[+x.dataset.task].values[x.dataset.f] = x.value; change(day, { tasks: ts }); } });
main.addEventListener('click', (e) => { const g = e.target.closest('#hmap'), [v, id] = route(); if (!g || v !== 'hole') return; const r = g.getBoundingClientRect(), k = holeOf(id).k, t = W[L]; spot = B.place(k.map, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); g.outerHTML = B.map(k, g.getAttribute('aria-label').replace(/[&<>"]/g, ''), spot); $('hread').textContent = t.bkAt(...B.measure(k.map, spot)); });
main.addEventListener('change', async (e) => { const x = e.target; if (x.type !== 'file' || !x.files[0]) return; const text = await x.files[0].text(); if (x.id === 'planFile') load(text); else attempt(() => { S = C.restore(S, text); }, () => W[L].restored); });
main.addEventListener('submit', (e) => {
  e.preventDefault(); if (e.target.id === 'nForm') { typed = false; return entry(Number($('nScore').value)); }
  if (e.target.id === 'rForm') return correct(C.fix, 0, Number($('rScore').value));
  const id = cur() === 'new' ? 'own-' + uid() : cur(), d = drill(id), own = !d || d.own, name = $('fName').value.trim(), how = $('fHow').value.split('\n').map((x) => x.trim()).filter(Boolean); if (!name || !how.length) return;
  const m = { ...S.drills[id], area: $('fArea').value, min: +$('fMin').value, state: +$('fState').value, v: (d?.v ?? 0) + 1, at: now() };
  if (own) { const of = +$('fOf').value; Object.assign(m, { own: true, owner: 'tourforge', name: { en: name, it: name, es: name }, how: { en: how, it: how, es: how }, seq: { num: of }, score: 'sum', low: false, target: Math.min(+$('fTarget').value, of) }); }
  else { m.name = { ...m.name, [L]: name }; m.how = { ...m.how, [L]: how }; if (d.seq) m.target = $('fTarget').value === '' ? null : +$('fTarget').value; }
  S.drills[id] = m; save(); LIB = C.library(DRILLS, S.drills); go('drill-' + id);
});
draw();
