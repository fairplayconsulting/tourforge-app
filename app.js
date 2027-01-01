import * as C from './core.js';
import { W } from './words.js';
import { DRILLS } from './drills.js';
const $ = (i) => document.getElementById(i), main = document.querySelector('main'), esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const KEY = 'tourforge', now = () => new Date().toISOString(), today = () => C.key(new Date()), uid = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
let S = C.empty(), L = /^it/.test(navigator.language) ? 'it' : 'en', day = today(), week = today(), from = 'today', say = '', sure = false, LIB = [];
const fail = (m) => { $('fail').textContent = m; $('fail').hidden = !m; };
try {
  L = localStorage.getItem(KEY + '-lang') || L;
  const raw = localStorage.getItem(KEY);
  if (raw) try { S = C.restore(C.empty(), raw); S.backupAt = JSON.parse(raw).backupAt ?? null; } catch { localStorage.setItem(`${KEY}-unread-${Date.now()}`, raw); fail(W[L].unread); }
} catch { fail(W[L].fail); }
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); fail(''); } catch { fail(W[L].fail); } }
navigator.storage?.persist?.().catch(() => {});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
// Another open copy of the app has saved: take its data, so that neither overwrites the other.
addEventListener('storage', (e) => { if (e.key !== KEY) return; if (!e.newValue) S = C.empty(); else try { S = C.restore(S, e.newValue); } catch { return; } draw(); });

const drill = (id) => LIB.find((d) => d.id === id);
const plan = (k) => S.days[k] ?? { title: '', note: '', drills: [], tasks: [], keep: '' };
const change = (k, o) => { S.days[k] = { ...plan(k), ...o, at: now() }; save(); };
const goal = (d) => (!d.seq ? '' : d.goal ? d.goal[L].replace('{t}', d.target) : W[L].gOf(d.target, d.seq.num));
const put = (r) => { const i = S.results.findIndex((x) => x.id === r.id); i < 0 ? S.results.push(r) : (S.results[i] = r); save(); };
// A drill is listed if it was planned or if it was done on that day.
const listed = (k) => [...new Set([...plan(k).drills, ...C.live(S).filter((r) => r.date === k && (r.done || r.shots.length)).map((r) => r.drill)])].filter(drill);
const fin = (k, id) => !!C.current(S, k, id)?.done, mins = (a) => a.reduce((n, i) => n + drill(i).min, 0);
const fig = (v, l) => `<div><strong>${v}</strong>${l}</div>`, short = (k) => C.toDate(k).toLocaleDateString(W[L].loc, { weekday: 'short', day: 'numeric', month: 'short' });
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const stale = () => C.live(S).some((r) => r.done && r.at > (S.backupAt ?? '')) && (!S.backupAt || Date.now() - Date.parse(S.backupAt) > 3 * 864e5);

const V = {
  today(t) {
    const p = plan(day), l = listed(day), ok = l.filter((i) => fin(day, i));
    return `<section><div class="hero"><div class="nav2"><button type="button" data-a="shift" data-n="-1" aria-label="${esc(short(C.shift(day, -1)))}">‹</button><span>${esc(t.day(C.toDate(day)))}</span><button type="button" data-a="shift" data-n="1" aria-label="${esc(short(C.shift(day, 1)))}">›</button></div>
    <h1>${esc(p.title || t.free)}</h1>${l.length ? `<div class="figs">${fig(mins(l), t.mins)}${fig(l.length, t.blocks)}${fig(ok.length, t.doneN)}</div>` : ''}
    <button class="cta" type="button" ${l.length ? 'data-a="start"' : 'data-go="library"'}>${!l.length ? t.pick : ok.length === l.length ? t.done : l.some((i) => C.current(S, day, i)?.shots.length) || ok.length ? t.cont : t.start}</button></div>
    ${!standalone() ? `<p class="warn">${t.install}</p>` : stale() ? `<p class="warn">${t.remind} <button class="link" type="button" data-go="data">${t.remindB}</button></p>` : ''}
    ${p.note ? `<p style="margin-top:16px">${esc(p.note)}</p>` : ''}
    ${l.length ? `<h2>${t.session}</h2><p class="soft">${t.state(ok.length, l.length)}</p><ul class="list">${l.map((i) => { const d = drill(i), r = C.current(S, day, i), h = C.history(S, i).map((x) => x.score), good = !r?.done || r.score === null || C.meets(r);
      return `<li><button class="item" type="button" data-go="drill-${esc(i)}"><span class="dot ${r?.done ? (good ? 'ok' : 'no') : ''}">${r?.done ? (good ? '✓' : '✗') : ''}</span><span><b>${esc(d.name[L])}</b><small>${d.min} ${t.min} · ${esc(goal(d) || t.area[d.area])}</small></span><span class="r">${r?.done && r.score !== null ? `${r.score}<small>${t.target.toLowerCase()} ${r.target}</small>` : `<small>${h.length ? `${t.best} ${C.best(d.low, h)}` : ''}</small>`}</span></button></li>`; }).join('')}</ul>` : `<p style="margin-top:20px">${t.none}</p>`}
    ${p.tasks.length ? `<h2>${t.tasks}</h2><ul class="tasks">${p.tasks.map((k, i) => `<li><b style="font-weight:600">${esc(k.text)}</b>${k.fields.length ? `<div class="fields">${k.fields.map((f) => `<label ${f ? '' : 'class="wide"'}>${esc(f)}<input id="f-${i}-${esc(f)}" data-task="${i}" data-f="${esc(f)}" value="${esc(k.values[f])}" ${f ? '' : `class="wide" aria-label="${esc(k.text)}"`} autocomplete="off"></label>`).join('')}</div>` : ''}</li>`).join('')}</ul>` : ''}
    <h2><label for="keep">${t.keep}</label></h2><div><textarea id="keep">${esc(p.keep)}</textarea></div></section>`;
  },
  week(t) {
    const ks = [...Array(7)].map((_, i) => C.shift(week, i - 2)), all = ks.flatMap(listed), dn = ks.flatMap((k) => listed(k).filter((i) => fin(k, i)));
    return `<section><div class="hero"><h1>${t.week}</h1><div class="figs">${fig(mins(all), t.mins)}${fig(mins(dn), `${t.min} ${t.doneN}`)}${fig(ks.filter((k) => listed(k).some((i) => fin(k, i))).length, t.sessions)}</div></div><ul style="margin-top:10px">${ks.map((k) => { const l = listed(k), m = mins(l.filter((i) => fin(k, i))), d = C.toDate(k);
      return `<li><button type="button" class="day ${k === today() ? 't' : ''}" style="${k === today() ? 'width:calc(100% + 36px)' : ''}" data-a="open" data-k="${k}"><time>${d.toLocaleDateString(t.loc, { weekday: 'short' })}<small>${d.toLocaleDateString(t.loc, { day: 'numeric', month: 'short' })}</small></time><span><b style="font-weight:600">${esc(plan(k).title)}</b><small>${l.map((i) => esc(drill(i).name[L])).join(', ')}</small></span><em>${l.length ? `${m ? `<span class="up">${m}</span> / ` : ''}${mins(l)} ${t.min}` : ''}</em></button></li>`; }).join('')}</ul>
      <p style="display:flex;justify-content:space-between;margin-top:8px"><button class="link" type="button" data-a="week" data-n="-7">‹ ${t.prev}</button><button class="link" type="button" data-a="week" data-n="7">${t.nextW} ›</button></p></section>`;
  },
  library(t) {
    return `<section><div class="hero"><h1>${t.lT(LIB.filter((d) => d.state !== 2 && d.owner === 'tourforge').length)}</h1><button class="cta" type="button" data-go="edit-new">${t.lNew}</button></div><div id="lList">${Object.keys(t.area).map((a) => { const l = LIB.filter((d) => d.area === a);
      return l.length ? `<h2>${t.area[a]}</h2><ul class="list">${l.map((d) => `<li><button class="item" type="button" data-go="drill-${esc(d.id)}" style="grid-template-columns:1fr auto${d.state === 2 ? ';opacity:.6' : ''}"><span><b>${esc(d.name[L])}</b><small>${d.min} ${t.min}${goal(d) ? ` · ${esc(goal(d))}` : ''}</small></span><span class="r"><small>${d.state ? t.states[d.state].split(' ')[0] : d.edited ? t.changed : ''}</small></span></button></li>`).join('')}</ul>` : ''; }).join('')}</div></section>`;
  },
  progress(t) {
    const P = LIB.map((d) => ({ d, h: C.history(S, d.id) })).filter((x) => x.h.length);
    if (!P.length) return `<section><div class="hero"><h1>${t.pNone}</h1></div><p style="margin-top:20px">${t.pNoneSub}</p></section>`;
    return `<section><div class="hero"><h1>${t.pT(P.filter((x) => C.meets(x.h.at(-1))).length, P.length)}</h1></div><p class="soft" style="margin-top:16px">${t.pSub}</p><ul class="bm">${P.map(({ d, h }) => { const a = h.map((r) => r.score), n = h.at(-1), w = 300, lo = Math.min(...a, n.target), hi = Math.max(...a, n.target), Y = (v) => { const k = (v - lo) / (hi - lo || 1); return 8 + (d.low ? k : 1 - k) * 42; }, X = (i) => (a.length === 1 ? w / 2 : 6 + (i * (w - 12)) / (a.length - 1));
      return `<li><div class="row"><b>${esc(d.name[L])}</b><em class="${C.meets(n) ? 'up' : 'down'}">${C.meets(n) ? t.onT : t.offT}</em></div><svg class="spark" viewBox="0 0 ${w} 58" preserveAspectRatio="none" role="img" aria-label="${a.join(', ')}"><line x1="0" x2="${w}" y1="${Y(n.target)}" y2="${Y(n.target)}" stroke="var(--flag)" stroke-width="2" stroke-dasharray="6 5" vector-effect="non-scaling-stroke"/>${a.length === 1 ? `<line x1="${w / 2 - 4}" x2="${w / 2 + 4}" y1="${Y(a[0])}" y2="${Y(a[0])}" stroke="var(--green)" stroke-width="7" vector-effect="non-scaling-stroke"/>` : `<polyline points="${a.map((v, i) => `${X(i)},${Y(v)}`).join(' ')}" fill="none" stroke="var(--green)" stroke-width="2.5" vector-effect="non-scaling-stroke"/>`}</svg><div class="vals"><span>${t.last} ${n.score} · ${t.best} ${C.best(d.low, a)}${d.low ? ` · ${t.lower}` : ''}</span><span>${t.target.toLowerCase()} ${n.target}</span></div></li>`; }).join('')}</ul></section>`;
  },
  data(t) {
    const b = (id, h, s, x) => `<h2>${h}</h2><p class="soft">${s}</p><div>${x}</div>`;
    return `<section><div class="hero"><h1>${t.dT}</h1><p style="color:#cfe3d8;margin:0">${t.dSub}</p></div><p class="say" role="status" style="margin-top:14px">${esc(say)}</p>
    ${b('b', `${t.lastB}: ${S.backupAt ? new Date(S.backupAt).toLocaleDateString(t.loc, { day: 'numeric', month: 'long' }) : t.never}`, t.bSub, `<button class="cta" type="button" data-a="backup">${t.bSave}</button>`)}
    ${b('c', t.cT, t.cSub, `<button class="cta" type="button" data-a="coach">${t.cBtn}</button>`)}
    ${b('p', t.plT, t.plSub, `<input id="planFile" type="file" accept=".json,application/json,text/plain" aria-label="${t.plT}"><textarea id="planText" aria-label="${t.plT}" style="margin-top:10px"></textarea><button class="link" type="button" data-a="plan">${t.plBtn}</button>`)}
    ${b('r', t.rT, t.rSub, `<input id="backFile" type="file" accept=".json,application/json" aria-label="${t.rT}">`)}
    ${b('x', t.xT, t.xSub, `<button class="link danger" type="button" data-a="wipe">${sure ? t.xSure : t.xBtn}</button>`)}</section>`;
  },
  drill(t, id) {
    const d = drill(id), r = C.current(S, day, id), q = r?.seq ?? d.seq, v = r?.shots ?? [], l = listed(day), nx = l[l.indexOf(id) + 1], tx = (o) => o?.[L] ?? o;
    const after = nx ? `<button class="cta" type="button" data-go="drill-${esc(nx)}">${t.next}</button>` : `<button class="cta" type="button" data-go="today">${t.finish}</button>`;
    const good = (x) => (q.good ? x <= q.good : x === 1), balls = !q || q.num ? '' : `<div class="balls">${v.map((x) => `<i class="${good(x) ? 'y' : 'n'}">${q.hole ? x : good(x) ? '✓' : '✗'}</i>`).join('')}${q.stations ? '<i></i>'.repeat(Math.max(0, C.size(q) - v.length)) : ''}</div>`;
    const un = `<button class="link" type="button" data-a="undo">${t.undo}</button>`, more = `<button class="link" type="button" data-a="again">${t.again}</button>`; let h;
    if (r?.done) {
      const old = C.history(S, id).filter((x) => x.id !== r.id).map((x) => x.score), nb = r.score !== null && old.length && (d.low ? r.score < C.best(1, old) : r.score > C.best(0, old));
      h = r.score === null ? `<div class="result"><strong>✓</strong>${t.marked}</div>${after}${un}` : `<div class="result"><strong>${r.score}</strong><b class="${C.meets(r) ? 'up' : 'down'}">${C.meets(r) ? t.hit : t.miss}</b> · ${t.target.toLowerCase()} ${r.target}${nb ? `<br><b>${t.newBest}</b>` : old.length ? `<br><span class="soft">${t.best} ${C.best(d.low, old)}</span>` : ''}${balls}</div>${after}${un}${more}`;
    } else if (!q) h = `<button class="cta" type="button" data-a="mark">${t.mark}</button>`;
    else if (q.num) h = `<form id="nForm"><label for="nScore">${t.total}</label><input id="nScore" type="number" inputmode="numeric" min="0" max="${q.num}" step="1" required><button class="cta">${t.saveScore}</button></form>`;
    else {
      const at = q.stations ? (q.hole ? `${t.hole} ${v.length + 1}` : tx(q.stations[Math.floor(v.length / q.each)])) : `${C.streak(v)} ${t.of} ${q.streak} ${t.row}`, sub = q.stations ? (q.hole || q.each === 1 ? '' : `${t.ball} ${(v.length % q.each) + 1} ${t.of} ${q.each}`) : `${t.ball} ${v.length + 1}`;
      h = `<p class="now" aria-live="polite">${esc(at)}</p><p class="soft">${sub || '&nbsp;'}</p><div class="pad">${q.opts.map((o) => `<button type="button" data-a="shot" data-v="${o.v}">${esc(o[L])}</button>`).join('')}</div>${balls}${v.length ? un : ''}`;
    }
    const s = short(day), on = plan(day).drills.includes(id);
    return `<section><div><button class="link" type="button" data-go="${from}">‹ ${t.back}</button></div><h1 style="font-size:32px;line-height:1.08;font-weight:800;margin:0 0 4px">${esc(d.name[L])}</h1><p class="soft">${esc(s)} · ${d.min} ${t.min}${goal(d) ? ` · ${t.target.toLowerCase()}: ${esc(goal(d))}` : ''}</p><div>${h}</div><h2>${t.how}</h2><div><ol>${d.how[L].map((x) => `<li>${esc(x)}</li>`).join('')}</ol><div class="coach">${d.state === 1 ? t.ok : t.own[d.owner] ?? t.own.tourforge}</div>
    <p style="margin:10px 0 0"><button class="link" type="button" data-a="plan-day">${esc(on ? t.drop(s) : t.add(s))}</button><button class="link" type="button" data-go="edit-${esc(id)}">${t.edit}</button></p></div></section>`;
  },
  edit(t, id) {
    const d = id === 'new' ? null : drill(id), n = !d || d.own;
    return `<section><div><button class="link" type="button" data-go="${d ? `drill-${esc(id)}` : 'library'}">‹ ${t.back}</button></div><h1 style="font-size:32px;line-height:1.08;font-weight:800;margin:0 0 4px">${d ? t.eEdit : t.eNew}</h1><p class="soft">${t.eSub}</p><form id="eForm">
    <label for="fName">${t.fName}</label><input id="fName" required maxlength="60" value="${esc(d?.name[L])}"><div class="two"><div><label for="fArea">${t.fArea}</label><select id="fArea">${Object.entries(t.area).map(([k, v]) => `<option value="${k}" ${k === (d?.area ?? 'putting') ? 'selected' : ''}>${v}</option>`).join('')}</select></div><div><label for="fMin">${t.fMin}</label><input id="fMin" type="number" inputmode="numeric" min="1" max="240" required value="${d?.min ?? 15}"></div></div>
    ${!d || d.seq ? `<div class="two"><div><label for="fTarget">${t.target}</label><input id="fTarget" type="number" inputmode="numeric" min="0" max="200" required value="${d?.target ?? 6}"></div>${n ? `<div><label for="fOf">${t.fOf}</label><input id="fOf" type="number" inputmode="numeric" min="1" max="200" required value="${d?.seq.num ?? 10}"></div>` : ''}</div>` : ''}
    <label for="fHow">${t.fHow}</label><textarea id="fHow" rows="6" required>${esc(d?.how[L].join('\n'))}</textarea><label for="fState">${t.fState}</label><select id="fState">${t.states.map((x, i) => `<option value="${i}" ${i === (d?.state ?? 0) ? 'selected' : ''}>${x}</option>`).join('')}</select><button class="cta">${t.save}</button>${d && (d.own || d.edited) ? `<button class="link" type="button" data-a="reset">${d.own ? t.del : t.reset}</button>` : ''}</form></section>`;
  },
};
const ICON = { today: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/>', week: '<path d="M4 6h16v14H4zM4 11h16M8 3v4M16 3v4"/>', library: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>', progress: '<path d="M7 21V3l11 4.5L7 12M4 21h7"/>', data: '<path d="M12 3v12M7 10l5 5 5-5M4 20h16"/>' };
function route() { const h = location.hash.slice(1), i = h.indexOf('-'), a = i < 0 ? h : h.slice(0, i), b = h.slice(i + 1); if (a === 'drill' && drill(b)) return ['drill', b]; if (a === 'edit' && (b === 'new' || drill(b))) return ['edit', b]; return [h in ICON ? h : 'today']; }
function draw() {
  LIB = C.library(DRILLS, S.drills); const t = W[L], [v, id] = route(); if (v === 'today' || v === 'library') from = v;
  document.documentElement.lang = L; $('lang').textContent = t.other; main.innerHTML = V[v](t, id);
  $('tabs').innerHTML = Object.keys(ICON).map((k) => `<button type="button" data-go="${k}" ${k === (v in ICON ? v : from) ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>${t.tabs[k]}</button>`).join('');
}
const go = (h) => { if (location.hash === '#' + h) { draw(); scrollTo(0, 0); } else location.hash = h; };
addEventListener('hashchange', () => { say = ''; sure = false; draw(); scrollTo(0, 0); });
$('lang').onclick = () => { L = L === 'it' ? 'en' : 'it'; try { localStorage.setItem(KEY + '-lang', L); } catch {} draw(); };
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
const load = (text) => { let n = 0; attempt(() => { S = C.loadPlan(S, text, now()); n = Object.keys(JSON.parse(text).days).length; }, () => W[L].loaded(n)); };
const cur = () => { const [v, id] = route(); return v === 'drill' || v === 'edit' ? id : null; };
const A = {
  shift: (b) => { day = C.shift(day, +b.n); draw(); }, week: (b) => { week = C.shift(week, +b.n); draw(); }, open: (b) => { day = b.k; go('today'); },
  start: () => { const i = listed(day).find((x) => !fin(day, x)); if (i) go('drill-' + i); },
  shot: (b) => entry(+b.v), mark: () => entry(1),
  undo: () => { put(C.undo(C.current(S, day, cur()), now())); draw(); },
  again: () => { put(C.start(drill(cur()), day, uid(), now())); draw(); },
  'plan-day': () => { const id = cur(), d = plan(day).drills; change(day, { drills: d.includes(id) ? d.filter((x) => x !== id) : [...d, id] }); draw(); },
  reset: () => { const id = cur(), own = drill(id).own; if (own) S.drills[id] = { ...S.drills[id], removed: true, at: now() }; else { delete S.drills[id]; } save(); go(own ? 'library' : 'drill-' + id); },
  backup, coach, plan: () => load($('planText').value),
  wipe: () => { if (!sure) { sure = true; const b = main.querySelector('[data-a=wipe]'); b.textContent = W[L].xSure; return; } sure = false; S = C.empty(); try { for (const k of Object.keys(localStorage)) if (k.startsWith(KEY) && k !== KEY + '-lang') localStorage.removeItem(k); } catch {} day = week = today(); shown(W[L].xDone); },
};
function entry(v) { const id = cur(), d = drill(id); put(C.enter(C.current(S, day, id) ?? C.start(d, day, uid(), now()), v, now())); draw(); }
document.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.go) go(b.dataset.go); else if (b.dataset.a) A[b.dataset.a](b.dataset); });
main.addEventListener('input', (e) => { const x = e.target; if (x.id === 'keep') change(day, { keep: x.value }); else if (x.dataset.task) { const ts = structuredClone(plan(day).tasks); ts[+x.dataset.task].values[x.dataset.f] = x.value; change(day, { tasks: ts }); } });
main.addEventListener('change', async (e) => { const x = e.target; if (x.type !== 'file' || !x.files[0]) return; const text = await x.files[0].text(); if (x.id === 'planFile') load(text); else attempt(() => { S = C.restore(S, text); }, () => W[L].restored); });
main.addEventListener('submit', (e) => {
  e.preventDefault(); if (e.target.id === 'nForm') return entry(Number($('nScore').value));
  const id = cur() === 'new' ? 'own-' + uid() : cur(), d = drill(id), own = !d || d.own, name = $('fName').value.trim(), how = $('fHow').value.split('\n').map((x) => x.trim()).filter(Boolean); if (!name || !how.length) return;
  const m = { ...S.drills[id], area: $('fArea').value, min: +$('fMin').value, state: +$('fState').value, v: (d?.v ?? 0) + 1, at: now() };
  if (own) { const of = +$('fOf').value; Object.assign(m, { own: true, owner: 'tourforge', name: { en: name, it: name }, how: { en: how, it: how }, seq: { num: of }, score: 'sum', low: false, target: Math.min(+$('fTarget').value, of) }); }
  else { m.name = { ...m.name, [L]: name }; m.how = { ...m.how, [L]: how }; if (d.seq) m.target = +$('fTarget').value; }
  S.drills[id] = m; save(); LIB = C.library(DRILLS, S.drills); go('drill-' + id);
});
draw();
