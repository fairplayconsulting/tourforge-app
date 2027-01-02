// The coaches' side of TourForge, on the database's own answers. What a person may see is decided by the database.
import * as S from './api.js?v=654afe235f';
import { GOALS } from './goals.js?v=654afe235f';
import { LANGS, first, flags } from './flags.js?v=654afe235f';
const { AREAS } = S, $ = (i) => document.getElementById(i), esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
let L = first(navigator.language), tab = 0, view = null, sel = 1, ask = null, X = null, busy = false, why = '';
try { const l = localStorage.getItem('tfcoach-lang'); if (LANGS.includes(l)) L = l; } catch { /* default */ }
const T = (en, it, es) => ({ it, es })[L] ?? en, loc = () => ({ it: 'it-IT', es: 'es-ES' })[L] ?? 'en-GB', area = (s) => T(...AREAS[s]), cap = (s) => s[0].toUpperCase() + s.slice(1);
const WHY = { offline: ['No connection. Nothing was saved.', 'Nessuna connessione. Nulla è stato salvato.', 'Sin conexión. No se ha guardado nada.'], 42501: ['The database refused this: you have no access to it.', 'Il database ha rifiutato: non hai accesso.', 'La base de datos lo ha rechazado: no tienes acceso.'], TF003: ['Not accepted: say why, or check the value.', 'Non accettato: spiega perché o controlla il valore.', 'No aceptado: explica por qué o revisa el valor.'],
  invalid_credentials: ['This test code is not right. Enter it again.', 'Il codice di prova non è giusto. Inseriscilo di nuovo.', 'El código de prueba no es correcto. Escríbelo de nuevo.'],
  server: ['Something went wrong. Try again.', 'Qualcosa non ha funzionato. Riprova.', 'Algo ha fallado. Inténtalo de nuevo.'] };
const say = (x) => { $('say').textContent = x; clearTimeout(say.t); say.t = setTimeout(() => { $('say').textContent = ''; }, 7000); };

// Calendar days are strings, never moments.
const pad = (n) => String(n).padStart(2, '0'), key = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const at = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const off = (o) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + o); return key(d); };
const fmt = (k, x) => (k === off(0) ? T('Today', 'Oggi', 'Hoy') : k === off(1) ? T('Tomorrow', 'Domani', 'Mañana') : k === off(-1) ? T('Yesterday', 'Ieri', 'Ayer') : at(k).toLocaleDateString(loc(), x ?? { weekday: 'long', day: 'numeric', month: 'long' }));

// Real names stay as they are; the invented people of the test are called by what they do.
const pn = (n) => { const p = PEOPLE.find((x) => x[1] === n); return p ? T(...p.slice(1)) : n; };
const who = (id) => pn(id === X.athlete.user ? X.athlete.name : id === X.me ? X.name : X.people.get(id)?.name ?? T('someone else', 'un’altra persona', 'otra persona'));
const D = (k) => X.drills.get(k) ?? { key: k, name_en: k, name_it: k, scope: 'technique', minutes: 0 };
const nm = (k) => esc(T(D(k).name_en, D(k).name_it, GOALS[k]?.[8] ?? D(k).name_en)), goal = (k, t) => (t === null || t === undefined ? '' : esc((GOALS[k]?.[T(0, 1, 7)] || '{t}').replace('{t}', t)));
const athlete = () => X.role === 'athlete', admin = () => X.role === 'admin', coach = () => X.role === 'coach';

async function load() {
  const me = S.me(), [[self], [a]] = await Promise.all([S.rows(`app_user?select=id,display_name,is_admin&id=eq.${me}`), S.rows('athlete?select=id,display_name&limit=1')]);
  if (!self) throw new S.Fail('signin');
  const mine = !!a && await S.rpc('i_am_athlete', { a: a.id });
  const x = { me, name: self.display_name, role: self.is_admin ? 'admin' : mine ? 'athlete' : 'coach', people: new Map(), drills: new Map(), results: [], changes: [], yes: [], log: [], scopes: [], athlete: a && { id: a.id, user: mine ? me : null, name: a.display_name } };
  if (x.role === 'admin') {
    const p = await S.rpc('admin_people'); if (!p.length) { x.none = true; return x; }
    x.athlete = { id: p[0].athlete_id, name: p[0].athlete_name }; for (const r of p) if (r.user_id) x.people.set(r.user_id, { name: r.display_name });
    if (!why) { x.locked = true; return x; }
    const d = await S.rpc('admin_read_activity', { p_athlete: x.athlete.id, p_reason: why });
    x.results = d.results.sort((a, b) => (b.day + b.created_at).localeCompare(a.day + a.created_at)); x.changes = d.plan.sort((a, b) => a.seq - b.seq); x.yes = d.coaches.filter((y) => !y.withdrawn_at); x.scopes = Object.keys(AREAS);
    for (const r of [...x.results, ...x.changes]) x.drills.set(r.drill_key, null);
    for (const [k, g] of Object.entries(GOALS)) x.drills.set(k, { key: k, name_en: g[2], name_it: g[3], scope: g[4], minutes: g[5], lower_is_better: g[6] });
    return x;
  }
  if (!x.athlete) { x.none = true; return x; }
  const id = x.athlete.id, [people, drills, results, changes, yes, log, grants] = await Promise.all([S.rpc('people', { a: id }), S.rows('training_drill?select=*&order=name_en'),
    S.rows(`training_result?select=id,day,drill_key,value,target,met,supersedes_id,created_at,scope&athlete_id=eq.${id}&day=gte.${off(-60)}&order=day.desc,created_at.desc`),
    S.rows(`plan_change?select=id,day,drill_key,action,target,reason,author,replaces,seq,scope&athlete_id=eq.${id}&day=gte.${off(0)}&day=lte.${off(6)}&order=seq`),
    S.rows(`coach_yes?select=id,coach_id,covers&athlete_id=eq.${id}&withdrawn_at=is.null`), x.role === 'athlete' ? S.rows('access_log?select=at,reason&order=at.desc&limit=30') : [],
    S.rows(`role_grant?select=user_id,scopes&user_id=eq.${me}&revoked_at=is.null`)]);
  for (const p of people) x.people.set(p.user_id, { name: p.display_name, scopes: p.scopes, coach: p.relation === 'coach' });
  for (const d of drills) x.drills.set(d.key, d);
  const old = new Set(results.map((r) => r.supersedes_id)); // the athlete also gets what was corrected
  Object.assign(x, { results: results.filter((r) => r.value !== null && !old.has(r.id)), changes, yes, log, scopes: x.role === 'athlete' ? Object.keys(AREAS) : Object.keys(AREAS).filter((s) => grants.some((g) => g.scopes.includes(s)) && yes.some((y) => y.covers.includes(s))) });
  return x;
}
/** The plan of a day: the latest change per drill. */
function planOf(day) {
  const last = new Map(), by = new Map(X.changes.map((c) => [c.id, c])); for (const c of X.changes) if (c.day === day) last.set(c.drill_key, c);
  const a = [...last.values()].map((c) => ({ ...c, was: c.replaces ? by.get(c.replaces) : null }));
  return { list: a.filter((c) => c.action === 'set'), gone: a.filter((c) => c.action === 'remove' && c.was && c.was.author !== c.author) };
}

const dot = (r) => (r.met === null ? '<span class="dot ok">✓</span>' : `<span class="dot ${r.met ? 'ok' : 'no'}">${r.met ? '✓' : '–'}</span>`);
const row = (r) => `<li><button class="it" data-a="drill" data-k="${esc(r.drill_key)}">${dot(r)}<span><b>${nm(r.drill_key)}</b><small>${r.target === null ? T('Done', 'Fatto', 'Hecho') : T('Target: ', 'Obiettivo: ', 'Objetivo: ') + goal(r.drill_key, r.target)}</small></span><span class="n">${r.target === null ? '' : r.value}</span></button></li>`;
const head = (x) => `<h2 style="font-size:28px;line-height:1.1">${x}</h2>`;
function activity() {
  const R = X.results.filter((r) => r.day >= off(-13) && r.day <= off(0)), wk = R.filter((r) => r.day > off(-7)), sc = wk.filter((r) => r.met !== null), hit = sc.filter((r) => r.met).length;
  const mins = (k) => R.filter((r) => r.day === k).reduce((s, r) => s + D(r.drill_key).minutes, 0), bars = [...Array(14)].map((_, i) => mins(off(i - 13))), top = Math.max(...bars, 1);
  const pct = (s, f) => { const a = R.filter((r) => r.scope === s && r.met !== null && f(r.day)), h = a.filter((r) => r.met).length; return a.length ? { p: Math.round(h / a.length * 100), n: a.length, h } : null; };
  const areas = X.scopes.map((s) => [s, pct(s, (k) => k > off(-7)), pct(s, (k) => k <= off(-7))]).filter((a) => a[1]);
  let h = `<div class="hero"><div class="w"><h1>${sc.length ? T(`${hit} of ${sc.length} targets met in the last 7 days`, `${hit} obiettivi su ${sc.length} raggiunti negli ultimi 7 giorni`, `${hit} de ${sc.length} objetivos alcanzados en los últimos 7 días`) : T(`${wk.length} exercises done in the last 7 days`, `${wk.length} esercizi fatti negli ultimi 7 giorni`, `${wk.length} ejercicios hechos en los últimos 7 días`)}</h1><div class="figs"><div><strong>${new Set(wk.map((r) => r.day)).size}</strong>${T('days trained', 'giorni di pratica', 'días de práctica')}</div><div><strong>${bars.slice(7).reduce((a, b) => a + b, 0)}</strong>${T('minutes planned', 'minuti previsti', 'minutos previstos')}</div><div><strong>${wk.length}</strong>${T('drills done', 'esercizi fatti', 'ejercicios hechos')}</div></div>
  <div class="strip" role="img" aria-label="${T('Practice minutes per day, last 14 days: ', 'Minuti di pratica al giorno, ultimi 14 giorni: ', 'Minutos de práctica por día, últimos 14 días: ') + bars.join(', ')}">${bars.map((m) => `<i class="${m ? '' : 'z'}" style="height:${m / top * 100}%"></i>`).join('')}</div><div class="cap"><span>${T('13 days ago', '13 giorni fa', 'hace 13 días')}</span><span>${T('practice per day', 'pratica al giorno', 'práctica por día')}</span><span>${T('today', 'oggi', 'hoy')}</span></div></div></div><div class="w">`;
  if (areas.length) h += `<h2>${T('Targets met, by area', 'Obiettivi raggiunti, per area', 'Objetivos alcanzados, por área')}</h2><p class="s">${T('Bar: last 7 days. Line: the 7 days before.', 'Barra: ultimi 7 giorni. Linea: i 7 giorni precedenti.', 'Barra: últimos 7 días. Línea: los 7 días anteriores.')}</p><ul>${areas.map(([s, n, b]) => `<li class="ar"><div><b>${area(s)}</b><span>${T(`${n.h} of ${n.n}`, `${n.h} su ${n.n}`, `${n.h} de ${n.n}`)}${b ? T(`, before ${b.h} of ${b.n}`, `, prima ${b.h} su ${b.n}`, `, antes ${b.h} de ${b.n}`) : ''}</span></div><div class="tr"><u style="width:${n.p}%"></u>${b ? `<s style="left:min(${b.p}%,calc(100% - 3px))"></s>` : ''}</div></li>`).join('')}</ul>`;
  h += `<h2>${T('What was trained', 'Cosa è stato allenato', 'Qué se ha entrenado')}</h2><p class="s">${R.length ? T('Tap a drill to see its progress.', 'Tocca un esercizio per vederne i progressi.', 'Toca un ejercicio para ver su progreso.') : T('Nothing in the last 14 days.', 'Niente negli ultimi 14 giorni.', 'Nada en los últimos 14 días.')}</p>`;
  for (const k of [...new Set(R.map((r) => r.day))]) h += `<h2 style="font-size:17px">${cap(fmt(k))}</h2><ul>${R.filter((r) => r.day === k).map(row).join('')}</ul>`;
  return h + '</div>';
}
function chart(k, rs) {
  const W = 340, H = 190, t = rs.at(-1).target, v = rs.map((r) => r.value), lo = Math.min(...v, t) - 1, hi = Math.max(...v, t) + 1, x = (i) => (rs.length < 2 ? W / 2 : 22 + i * (W - 88) / (rs.length - 1)), y = (n) => 18 + (hi - n) / (hi - lo) * (H - 50);
  return `<svg class="c" viewBox="0 0 ${W} ${H}" role="img" aria-label="${v.join(', ')}"><line x1="0" x2="${W - 48}" y1="${y(t)}" y2="${y(t)}" stroke="var(--flag)" stroke-width="2" stroke-dasharray="5 4"/><text x="${W - 44}" y="${y(t) + 4}">${T('target', 'obiett.', 'objetivo')}</text><polyline fill="none" stroke="var(--green)" stroke-width="2" points="${rs.map((r, i) => `${x(i)},${y(r.value)}`).join(' ')}"/>${rs.map((r, i) => `<circle cx="${x(i)}" cy="${y(r.value)}" r="6" fill="var(--green)" stroke="var(--bg)" stroke-width="2"/><text x="${x(i)}" y="${y(r.value) - 11}" text-anchor="middle" style="fill:var(--ink);font-weight:600">${r.value}</text><text x="${x(i)}" y="${H - 4}" text-anchor="middle">${at(r.day).toLocaleDateString(loc(), { day: 'numeric', month: 'numeric' })}</text>`).join('')}</svg>`;
}
function drill(k) {
  const d = D(k), rs = X.results.filter((r) => r.drill_key === k).reverse(), sc = rs.filter((r) => r.target !== null).slice(-7), t = sc.at(-1)?.target ?? d.target;
  return `<div class="w"><button class="lk" data-a="back" style="margin-top:10px">‹ ${T('Back', 'Indietro', 'Atrás')}</button>${head(nm(k))}<p class="s">${area(d.scope)}, ${d.minutes} min. ${t === null || t === undefined ? '' : `${T('Target: ', 'Obiettivo: ', 'Objetivo: ') + goal(k, t)}. ${d.lower_is_better ? T('Fewer is better.', 'Meno è meglio.', 'Menos es mejor.') : T('More is better.', 'Più è meglio.', 'Más es mejor.')}`}</p>${sc.length ? chart(k, sc) : ''}
  ${athlete() ? `<h2>${T('Add a result for today', 'Aggiungi un risultato di oggi', 'Añadir un resultado de hoy')}</h2><div class="two"><input id="val" type="number" inputmode="numeric" min="0" max="999" aria-label="${T('Your score', 'Il tuo punteggio', 'Tu resultado')}"><button class="cta" data-a="log" data-k="${esc(k)}">${T('Save', 'Salva', 'Guardar')}</button></div>${rs.length ? `<h2>${T('Correct a result', 'Correggi un risultato', 'Corregir un resultado')}</h2><p class="s">${T('Coaches see only the corrected one.', 'I coach vedono solo quello corretto.', 'Los entrenadores solo ven el corregido.')}</p><ul>${[...rs].reverse().map((r) => `<li class="pl"><div class="h"><span>${cap(fmt(r.day))}</span><span class="st"><button data-a="fix" data-id="${r.id}" data-d="-1" aria-label="${T('One less', 'Uno in meno', 'Uno menos')}">−</button><b>${r.value}</b><button data-a="fix" data-id="${r.id}" data-d="1" aria-label="${T('One more', 'Uno in più', 'Uno más')}">+</button></span></div><button class="lk red" data-a="del" data-id="${r.id}">${T('Delete', 'Elimina', 'Eliminar')}</button></li>`).join('')}</ul>` : ''}` : ''}
  ${coach() ? `<button class="alt" data-a="toplan" data-k="${esc(k)}" style="width:100%;margin-top:14px">${T('Set it in the plan', 'Inseriscilo nel programma', 'Ponerlo en el plan')}</button>` : ''}</div>`;
}
const from = (x) => (x.was && x.was.author !== x.author ? `<small>${T('Changed by ', 'Modificato da ', 'Cambiado por ')}${esc(who(x.author))}${x.was.target === null || x.was.target === x.target ? '' : T(`: was ${x.was.target}, set by `, `: era ${x.was.target}, deciso da `, `: era ${x.was.target}, decidido por `) + esc(who(x.was.author))}</small>${x.reason ? `<small>“${esc(x.reason)}”</small>` : ''}` : `<small>${T('Set by: ', 'Deciso da: ', 'Decidido por: ')}${esc(who(x.author))}</small>`);
const askBox = (x) => `<div class="q"><label for="why">${ask.act === 'remove' ? T('Remove it? ', 'Vuoi toglierlo? ', '¿Quitarlo? ') : T(`New target: ${ask.t}. `, `Nuovo obiettivo: ${ask.t}. `, `Nuevo objetivo: ${ask.t}. `)}${x.author === X.me ? '' : `${T('This was set by ', 'È stato deciso da ', 'Lo ha decidido ')}${esc(who(x.author))}. ${T('Say why; the coaches of this area and the athlete will see it.', 'Spiega perché: lo vedranno l’atleta e i coach di quest’area.', 'Explica por qué: lo verán la jugadora y los entrenadores de esta área.')}`}</label>${x.author === X.me ? '' : '<textarea id="why" rows="2" style="margin-top:8px"></textarea>'}<div class="two"><button class="cta" data-a="do">${T('Confirm', 'Conferma', 'Confirmar')}</button><button class="alt" data-a="cancel">${T('Cancel', 'Annulla', 'Cancelar')}</button></div></div>`;
function plan() {
  const ro = admin(), day = off(sel), { list, gone } = planOf(day), lib = [...X.drills.values()].filter((d) => !d.retired && X.scopes.includes(d.scope) && !list.some((x) => x.drill_key === d.key));
  return `<div class="w">${head(T('Plan the next days', 'Programma i prossimi giorni', 'Planifica los próximos días'))}<p class="s">${ro ? T('You can look, not change.', 'Puoi guardare, non modificare.', 'Puedes mirar, no cambiar.') : `${T('Your areas: ', 'Le tue aree: ', 'Tus áreas: ')}${X.scopes.map(area).join(', ')}.`}</p>
  <div class="days">${[...Array(7)].map((_, o) => `<button data-a="day" data-o="${o}" aria-pressed="${o === sel}">${at(off(o)).toLocaleDateString(loc(), { weekday: 'short' })}<b>${at(off(o)).getDate()}</b></button>`).join('')}</div>
  <h2>${cap(fmt(day))}</h2><ul>${list.map((x) => { const q = ask?.k === x.drill_key, k = esc(x.drill_key); return `<li class="pl"><div class="h"><span><b>${nm(x.drill_key)}</b><small>${D(x.drill_key).minutes} min${x.target === null ? '' : `, ${goal(x.drill_key, q && ask.act === 'set' ? ask.t : x.target)}`}</small>${from(x)}</span>${x.target === null || ro ? '' : `<span class="st"><button data-a="t" data-k="${k}" data-d="-1" aria-label="${T('Lower the target', 'Abbassa l’obiettivo', 'Bajar el objetivo')}">−</button><b>${q && ask.act === 'set' ? ask.t : x.target}</b><button data-a="t" data-k="${k}" data-d="1" aria-label="${T('Raise the target', 'Alza l’obiettivo', 'Subir el objetivo')}">+</button></span>`}</div>${ro ? '' : q ? askBox(x) : `<button class="lk red" data-a="rm" data-k="${k}">${T('Remove', 'Togli', 'Quitar')}</button>`}</li>`; }).join('') || `<li class="msg s">${T('Nothing planned.', 'Niente in programma.', 'Nada previsto.')}</li>`}${gone.map((x) => `<li class="msg s"><s>${nm(x.drill_key)}</s><small>${T('Removed by ', 'Tolto da ', 'Quitado por ')}${esc(who(x.author))}${x.reason ? `: “${esc(x.reason)}”` : ''}</small></li>`).join('')}</ul>
  ${lib.length && !ro ? `<label for="add" class="s" style="display:block;margin-top:16px">${T('Add a drill', 'Aggiungi un esercizio', 'Añadir un ejercicio')}</label><select id="add">${lib.map((d) => `<option value="${esc(d.key)}">${nm(d.key)} (${area(d.scope)}, ${d.minutes} min)</option>`).join('')}</select><button class="cta" data-a="add">${T('Add to this day', 'Aggiungi a questo giorno', 'Añadir a este día')}</button>` : ''}</div>`;
}
function today() {
  const { list } = planOf(off(0)), done = X.results.filter((r) => r.day === off(0)), min = list.reduce((s, x) => s + D(x.drill_key).minutes, 0);
  return `<div class="hero"><div class="w"><h1>${T('Today’s training', 'L’allenamento di oggi', 'El entrenamiento de hoy')}</h1><div class="figs"><div><strong>${list.length}</strong>${T('drills', 'esercizi', 'ejercicios')}</div><div><strong>${min}</strong>${T('minutes', 'minuti', 'minutos')}</div><div><strong>${done.length}</strong>${T('done', 'fatti', 'hechos')}</div></div></div></div><div class="w"><h2>${T('The session', 'La sessione', 'La sesión')}</h2><ul>${list.map((x) => { const r = done.find((y) => y.drill_key === x.drill_key); return r ? row(r) : `<li><button class="it" data-a="drill" data-k="${esc(x.drill_key)}"><span class="dot wait"></span><span><b>${nm(x.drill_key)}</b><small>${goal(x.drill_key, x.target)}</small>${from(x)}</span><span class="n"><small>${D(x.drill_key).minutes} min</small></span></button></li>`; }).join('') || `<li class="msg s">${T('Nothing planned.', 'Niente in programma.', 'Nada previsto.')}</li>`}</ul></div>`;
}
const looks = (l) => `<ul>${l.map((x) => `<li class="msg">${T('The operator opened the training data', 'Il gestore ha aperto i dati di allenamento', 'La administración ha abierto los datos de entrenamiento')}<small>${new Date(x.at).toLocaleString(loc(), { dateStyle: 'medium', timeStyle: 'short' })}. ${T('Reason: ', 'Motivo: ', 'Motivo: ')}${esc(x.reason)}</small></li>`).join('') || `<li class="msg s">${T('None yet.', 'Ancora nessuno.', 'Ninguna todavía.')}</li>`}</ul>`;
function access() {
  return `<div class="w">${head(T('Who sees my training', 'Chi vede i miei allenamenti', 'Quién ve mis entrenamientos'))}<p class="s">${T('You decide for each coach, and can change your mind at any time. Turning a coach off closes everything for that coach at once.', 'Decidi tu per ogni coach e puoi cambiare idea in qualsiasi momento. Se togli l’accesso, per quel coach si chiude subito tutto.', 'Tú decides para cada entrenador y puedes cambiar de idea en cualquier momento. Si le quitas el acceso, todo se cierra al instante para esa persona.')}</p><ul>${[...X.people].filter(([, p]) => p.coach).map(([id, p]) => { const y = X.yes.some((z) => z.coach_id === id); return `<li class="sw"><span><b>${esc(pn(p.name))}</b><br><span class="s">${Object.keys(AREAS).filter((s) => p.scopes?.includes(s)).map(area).join(', ')}</span></span><button class="${y ? 'cta' : 'alt'}" style="width:auto;margin:0;padding:0 14px" data-a="yesno" data-id="${id}" aria-pressed="${y}">${y ? T('Can see', 'Può vedere', 'Puede ver') : T('Closed', 'Chiuso', 'Cerrado')}</button></li>`; }).join('')}</ul>
  <h2>${T('The operator', 'Il gestore', 'La administración')}</h2><p class="s">${T('Checks that the app works. Can read results and plans, never a note, and cannot change anything. Every look is listed here.', 'Controlla che l’app funzioni. Può leggere risultati e programmi, mai una nota, e non può modificare nulla. Ogni accesso è elencato qui.', 'Comprueba que la app funciona. Puede leer resultados y planes, nunca una nota, y no puede cambiar nada. Cada consulta aparece aquí.')}</p>${looks(X.log)}</div>`;
}
const PEOPLE = [['allround', 'All-round coach', 'Coach generale', 'Entrenador general'], ['putting', 'Personal putting coach', 'Coach personale di putting', 'Entrenador personal de putt'], ['nationalputting', 'National team, putting', 'Nazionale, putting', 'Selección nacional, putt'], ['nationallong', 'National team, long game', 'Nazionale, gioco lungo', 'Selección nacional, juego largo'], ['mental', 'Mental coach', 'Mental coach', 'Entrenador mental'], ['ada', 'Ada, the athlete', 'Ada, l’atleta', 'Ada, la jugadora'], ['operator', 'Operator', 'Gestore', 'Administración']];
// The test code comes with the link (#code=...) and is remembered once it has worked, so a tester only taps a person.
let code = new URLSearchParams(location.hash.slice(1)).get('code') ?? '';
if (code) history.replaceState(null, '', location.pathname);
else try { code = localStorage.getItem('tfcoach-code') ?? ''; } catch { /* typed each time */ }
const signin = () => `<div class="w in">${head(T('Whose view do you want to open?', 'Quale vista vuoi aprire?', '¿Qué vista quieres abrir?'))}<p>${T('This is the test version. The athlete, the coaches and all results are invented.', 'Questa è la versione di prova. Atleta, coach e risultati sono inventati.', 'Esta es la versión de prueba. La jugadora, los entrenadores y todos los resultados son inventados.')}</p>
  ${code ? '' : `<label for="code">${T('Test code', 'Codice di prova', 'Código de prueba')}</label><input id="code" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false">`}
  <ul style="margin-top:12px">${PEOPLE.map(([k, ...n]) => `<li><button class="alt" style="width:100%;margin:5px 0" data-a="as" data-k="${k}">${T(...n)}</button></li>`).join('')}</ul>${code ? `<button class="lk" data-a="newcode">${T('Use another code', 'Usa un altro codice', 'Usar otro código')}</button>` : ''}</div>`;
const none = () => `<div class="w">${head(T('No access', 'Nessun accesso', 'Sin acceso'))}<p>${T('Nothing is visible here until the athlete says yes to you.', 'Qui non si vede nulla finché l’atleta non ti dà il consenso.', 'Aquí no se ve nada hasta que la jugadora te dé su consentimiento.')}</p></div>`;
const locked = () => `<div class="w in">${head(T('Open the training data', 'Apri i dati di allenamento', 'Abrir los datos de entrenamiento'))}<p>${T('The athlete will see that you looked, when, and why.', 'L’atleta vedrà che hai guardato, quando e perché.', 'La jugadora verá que has consultado los datos, cuándo y por qué.')}</p><form id="look"><label for="reason">${T('Reason', 'Motivo', 'Motivo')}</label><input id="reason" minlength="5" maxlength="200" required value="${T('checking that the app works', 'controllo che l’app funzioni', 'comprobación de que la app funciona')}"><button class="cta">${T('Open', 'Apri', 'Abrir')}</button></form></div>`;
const tabs = () => (athlete() ? [[T('Today', 'Oggi', 'Hoy'), today], [T('Results', 'Risultati', 'Resultados'), activity], [T('Plan', 'Programma', 'Plan'), plan], [T('Access', 'Accessi', 'Acceso'), access]] : [[T('Activity', 'Attività', 'Actividad'), activity], [T('Plan', 'Programma', 'Plan'), plan]]);
function draw(top) {
  document.documentElement.lang = L; $('lang').innerHTML = flags(L); $('out').textContent = T('Change person', 'Cambia persona', 'Cambiar persona'); $('out').hidden = !S.me();
  $('name').textContent = X ? (X.athlete && !athlete() ? `${pn(X.name)} · ${pn(X.athlete.name)}` : pn(X.name)) : ''; $('note').textContent = T('Test version: invented athlete and results.', 'Versione di prova: atleta e risultati inventati.', 'Versión de prueba: jugadora y resultados inventados.');
  const t = X && !X.none && !X.locked ? tabs() : null; $('bar').hidden = !t;
  if (t) { $('nav').innerHTML = t.map((x, i) => `<button data-a="tab" data-i="${i}" ${i === tab ? 'aria-current="page"' : ''}>${x[0]}</button>`).join(''); $('nav').style.gridTemplateColumns = `repeat(${t.length},1fr)`; }
  $('m').innerHTML = !S.me() ? signin() : !X ? `<div class="w"><p style="margin-top:24px">${T('Loading…', 'Caricamento…', 'Cargando…')}</p><button class="alt" data-a="reload">${T('Try again', 'Riprova', 'Reintentar')}</button></div>` : X.none ? none() : X.locked ? locked() : view ? drill(view) : t[tab][1]();
  if (top) scrollTo(0, 0);
}
const failed = (e) => { if (e.code === 'signin') { X = null; why = ''; } say(T(...(e.code === 'signin' ? ['Please sign in again.', 'Accedi di nuovo.', 'Vuelve a entrar.'] : WHY[e.code] ?? WHY.server)) + (WHY[e.code] || e.code === 'signin' ? '' : ` (${e.code ?? e.name}${e.status ? ` ${e.status}` : ''}: ${String(e.message).slice(0, 80)})`)); console.error(e); draw(); };
async function refresh(top) { if (!S.me()) return draw(top); try { X = await load(); draw(top); } catch (e) { failed(e); } }
/** One change at a time; the screen then shows what the database has, not what was asked for. */
async function save(f, ok) { if (busy) return; busy = true; try { await f(); ask = null; X = await load(); say(ok); draw(); } catch (e) { failed(e); } finally { busy = false; } }
const change = (k, action, target, reason) => save(() => S.add('plan_change', { athlete_id: X.athlete.id, day: off(sel), drill_key: k, action, target, reason: reason || null, author: X.me }), T('Saved. The athlete sees it now.', 'Salvato. L’atleta lo vede subito.', 'Guardado. La jugadora ya lo ve.'));
const result = (r, value) => save(() => S.add('training_result', { athlete_id: X.athlete.id, day: r.day, drill_key: r.drill_key, value, supersedes_id: r.id ?? null, created_by: X.me }), value === null ? T('Result deleted.', 'Risultato eliminato.', 'Resultado eliminado.') : T('Saved.', 'Salvato.', 'Guardado.'));
const planned = (k) => planOf(off(sel)).list.find((x) => x.drill_key === k), find = (id) => X.results.find((r) => r.id === id);
const A = {
  tab: (d) => { tab = +d.i; view = ask = null; draw(true); }, drill: (d) => { view = d.k; draw(true); }, back: () => { view = null; draw(); }, day: (d) => { sel = +d.o; ask = null; draw(); }, cancel: () => { ask = null; draw(); }, reload: () => refresh(true),
  toplan: (d) => { view = null; tab = 1; draw(true); const s = $('add'); if (s && [...s.options].some((o) => o.value === d.k)) s.value = d.k; },
  t: (d) => { const x = planned(d.k), t = (ask?.k === d.k && ask.act === 'set' ? ask.t : x.target) + +d.d; if (t < 0 || t > 999) return; const w = $('why')?.value; ask = { k: d.k, t, act: 'set' }; draw(); if (w && $('why')) $('why').value = w; },
  rm: (d) => { ask = { k: d.k, act: 'remove' }; draw(); }, add: () => { const k = $('add').value; change(k, 'set', D(k).target ?? null, planOf(off(sel)).gone.some((x) => x.drill_key === k) ? T('added again', 'inserito di nuovo', 'añadido de nuevo') : ''); },
  do: () => { const x = planned(ask.k), y = $('why')?.value.trim() ?? ''; if (x.author !== X.me && !y) return say(T('Say why first.', 'Prima spiega perché.', 'Explica primero por qué.')); change(ask.k, ask.act, ask.act === 'set' ? ask.t : null, y); },
  log: (d) => { const v = $('val').value; if (!/^\d{1,3}$/.test(v)) return say(T('Enter a whole number.', 'Inserisci un numero intero.', 'Escribe un número entero.')); result({ day: off(0), drill_key: d.k }, +v); },
  fix: (d) => { const r = find(d.id), v = r.value + +d.d; if (v >= 0) result(r, v); }, del: (d) => result(find(d.id), null),
  newcode: () => { code = ''; draw(); },
  as: async (d) => {
    const c = (code || $('code').value).toLowerCase().replace(/[^a-z0-9-]/g, ''); if (!c) return say(T('Enter the test code first.', 'Prima inserisci il codice di prova.', 'Escribe primero el código de prueba.'));
    if (busy) return; busy = true; say(T('Opening…', 'Apertura…', 'Abriendo…'));
    try { await S.password(`${d.k}@example.com`, c); code = c; try { localStorage.setItem('tfcoach-code', c); } catch { /* typed each time */ } tab = 0; X = null; say(''); await refresh(true); }
    catch (e) { if (e.code === 'invalid_credentials') code = ''; failed(e); } finally { busy = false; }
  },
  yesno: (d) => { const y = X.yes.find((z) => z.coach_id === d.id); save(() => (y ? S.close(`coach_yes?id=eq.${y.id}`, { withdrawn_at: new Date(Date.now() + 1000).toISOString() }) : S.add('coach_yes', { athlete_id: X.athlete.id, coach_id: d.id, covers: X.people.get(d.id).scopes, given_by: X.me, evidence: 'in the app' })), y ? T('Access closed.', 'Accesso chiuso.', 'Acceso cerrado.') : T('Access given.', 'Accesso dato.', 'Acceso concedido.')); },
};
document.addEventListener('click', async (e) => {
  const l = e.target.closest('[data-lang]')?.dataset.lang; if (l) { L = l; try { localStorage.setItem('tfcoach-lang', L); } catch { /* this visit only */ } return draw(); }
  if (e.target.closest('#out')) { X = view = ask = null; why = ''; tab = 0; sel = 1; busy = false; S.signOut(); return draw(true); }
  const b = e.target.closest('[data-a]'); if (b) A[b.dataset.a](b.dataset);
});
document.addEventListener('submit', async (e) => {
  e.preventDefault(); if (busy) return; busy = true; const id = e.target.id;
  try {
    if (id === 'look') { why = $('reason').value.trim(); await refresh(true); }
  } catch (x) { failed(x); } finally { busy = false; }
});
// Back from the background: show what changed meanwhile, unless something is being written. The operator asks again on purpose.
document.addEventListener('visibilitychange', () => { if (!document.hidden && X && !admin() && !ask && !busy && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) refresh(); });
const l = S.fromLink(); draw(); if (l === 'bad') say(T('This link has expired or was already used. Ask for a new one.', 'Questo link è scaduto o già usato. Chiedine un altro.', 'Este enlace ha caducado o ya se ha usado. Pide uno nuevo.')); refresh();
