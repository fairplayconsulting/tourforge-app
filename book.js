// The birdie book: one hole as a map drawn from outlines, in metres from the tee. The app ships no course and no
// player's numbers. Both arrive in the private message that is pasted in, and stay on the phone.
const num = (x) => typeof x === 'number' && Number.isFinite(x), pt = (p) => Array.isArray(p) && p.length === 2 && p.every(num), text = (o) => !!o && typeof o === 'object' && typeof o.en === 'string';
const shapes = (a) => Array.isArray(a) && a.every((p) => Array.isArray(p) && p.length > 2 && p.every(pt));
/** Whether the book of one hole is complete. Everything drawn is a number, so nothing pasted can reach the page as code. */
export function okHole(k) {
  const m = k?.map;
  return !!m && [k.d, k.w, k.up, m.top, m.bot, m.cx].every(num) && m.top > m.bot && Array.isArray(m.line) && m.line.length > 1 && m.line.every(pt) && ['green', 'sand', 'water', 'fair'].every((x) => shapes(m[x]))
    && Array.isArray(k.z) && k.z.every((z) => Array.isArray(z) && text(z[0]) && num(z[1]) && num(z[2])) && ['tee', 'shot', 'flag'].includes(k.kind) && text(k.q) && Array.isArray(k.wind) && k.wind.length === 2 && k.wind.every(text)
    && Array.isArray(k.rows) && k.rows.every((r) => Array.isArray(r) && r.length === 6 && text(r[0]) && num(r[1]) && (r[2] === null || num(r[2]) || typeof r[2] === 'string') && r.slice(3).every((x) => typeof x === 'string'));
}
const H = 500, W = 320, scale = (m) => H / (m.top - m.bot);
/** A place on the map, from a position inside the drawing (0 to 1), in metres from the tee. */
export const place = (m, fx, fy) => [m.cx + (fx * W - W / 2) / scale(m), m.top - (fy * H) / scale(m)];
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** Straight metres from the tee and to the centre of the green. */
export const measure = (m, p) => [Math.round(far(p, m.line[0])), Math.round(far(p, m.line.at(-1)))];
function along(line, d) {
  for (let i = 1; i < line.length; i++) { const l = far(line[i - 1], line[i]); if (d <= l) return line[i - 1].map((v, j) => v + ((line[i][j] - v) * d) / l); d -= l; }
  return line.at(-1);
}
/** Where the line of play first comes within r metres of the green's centre. */
function within(line, r) { const c = line.at(-1); for (let d = 0; d < 700; d += 1) { const p = along(line, d); if (far(p, c) <= r) return p; } return c; }
export function map(k, label, at) {
  const m = k.map, s = scale(m), P = ([x, y]) => [+((x - m.cx) * s + W / 2).toFixed(1), +((m.top - y) * s).toFixed(1)], path = (a) => a.map((p) => 'M' + p.map((q) => P(q).join(' ')).join('L') + 'Z').join(''), c = P(m.line.at(-1)), tee = P(m.line[0]), total = far(m.line[0], m.line.at(-1));
  const tag = (x, y, t, bg, fg) => { const w = String(t).length * 8 + 12, X = Math.min(W - w / 2 - 2, Math.max(w / 2 + 2, x)); return `<rect x="${X - w / 2}" y="${y - 10}" width="${w}" height="20" rx="6" fill="${bg}"/><text x="${X}" y="${y + 5}" text-anchor="middle" style="fill:${fg};font-weight:700">${t}</text>`; };
  const arcs = [50, 100, 150, 200].filter((r) => r < total - 40).map((r) => { const q = P(within(m.line, r)), R = r * s, a = Math.atan2(q[1] - c[1], q[0] - c[0]), e = (b) => `${(c[0] + R * Math.cos(b)).toFixed(1)} ${(c[1] + R * Math.sin(b)).toFixed(1)}`, o = Math.min(0.5, 60 / R); return `<path d="M${e(a - o)}A${R.toFixed(1)} ${R.toFixed(1)} 0 0 1 ${e(a + o)}" fill="none" stroke="#fff" stroke-width="1.5"/>${tag(c[0] + R * Math.cos(a + o) - 14, c[1] + R * Math.sin(a + o), r, '#12352a', '#fff')}`; }).join('');
  const dr = k.kind === 'flag' ? null : P(along(m.line, k.rows[0][1])), t = at && P(at);
  return `<svg id="hmap" viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}" style="border-radius:14px;cursor:crosshair"><rect width="${W}" height="${H}" fill="#8fa77c"/><path d="${path(m.fair)}" fill="#b5cf95"/><path d="${path(m.water)}" fill="#5aa3d8"/><path d="${path(m.sand)}" fill="#f5e6b3"/><path d="${path(m.green)}" fill="#2f9e58" stroke="#12352a"/>
  <path d="M${m.line.map((p) => P(p).join(' ')).join('L')}" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="6 5"/>${arcs}${dr ? `<circle cx="${dr[0]}" cy="${dr[1]}" r="7" fill="#f7b500" stroke="#12352a" stroke-width="2"/>` : ''}<circle cx="${tee[0]}" cy="${tee[1]}" r="6" fill="#1c5fd1" stroke="#fff" stroke-width="2"/><circle cx="${c[0]}" cy="${c[1]}" r="3.5" fill="#fff" stroke="#12352a"/>${t ? `<path d="M${tee.join(' ')}L${t.join(' ')}L${c.join(' ')}" fill="none" stroke="#12352a" stroke-width="2"/><circle cx="${t[0]}" cy="${t[1]}" r="8" fill="#d23a1f" stroke="#fff" stroke-width="2.5"/>` : ''}</svg>`;
}
