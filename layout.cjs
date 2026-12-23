// Deterministic force layout computed once at build time, no network needed.
const { nodes, links } = JSON.parse(require("fs").readFileSync(0, "utf8"));
const names = Object.keys(nodes),
  pts = [],
  edges = [],
  index = new Map();
function add(key, x, y, hub = false) {
  if (index.has(key)) return index.get(key);
  const p = { key, x, y, vx: 0, vy: 0, hub };
  index.set(key, p);
  pts.push(p);
  return p;
}
for (const [i, n] of names.entries()) {
  const a = i * 2.4,
    r = 55 * Math.sqrt(i);
  add(n, Math.cos(a) * r * 1.6, Math.sin(a) * r, true);
}
for (const [i, n] of names.entries()) {
  let p = index.get(n);
  for (const m of names.slice(i + 1))
    if (links[n][m] || links[m][n]) edges.push([p, index.get(m), true]);
}
function relax(count, phase) {
  const L = pts.length;
  for (let step = 0; step < count; step++) {
    const cooling = 1 - step / count;
    for (let i = 0; i < L; i++) {
      const p = pts[i];
      for (let j = 0; j < i; j++) {
        const q = pts[j],
          x = p.x - q.x,
          y = p.y - q.y,
          s = x * x + y * y + 0.01;
        const both = p.hub && q.hub,
          one = p.hub || q.hub;
        if (!both && s > 26000) continue;
        const d = Math.sqrt(s),
          min = both ? 143 : one ? 46 : 24;
        const rep =
          (both ? 160 : one ? 12 : 5) / s + (Math.max(0, min - d) * 0.21) / d;
        p.vx += x * rep;
        p.vy += y * rep;
        q.vx -= x * rep;
        q.vy -= y * rep;
      }
    }
    for (const [p, q, both] of edges) {
      const x = p.x - q.x,
        y = p.y - q.y,
        d = Math.hypot(x, y) || 1;
      const f = (both ? 0.004 : 0.048) * (1 - (both ? 175 : 52) / d);
      p.vx -= x * f;
      p.vy -= y * f;
      q.vx += x * f;
      q.vy += y * f;
    }
    for (const p of pts) {
      const factor = p.hub ? 1 : 0.15;
      p.vx -= p.x * 0.0027 * factor;
      p.vy -= p.y * 0.007 * factor;
      const speed =
        Math.min(1, (0.1 + cooling * 13) / (Math.hypot(p.vx, p.vy) || 1)) *
        (phase && p.hub ? 0.42 : 1);
      p.x += p.vx * speed;
      p.y += p.vy * speed;
      p.vx *= 0.58;
      p.vy *= 0.58;
    }
  }
}
relax(300, false);
for (const n of names) {
  const p = index.get(n);
  let i = 0;
  for (const type of ["courses", "jobs"])
    for (const t of nodes[n][type]) {
      const a = 2.4 * i++ + names.indexOf(n),
        r = 42 + i * 2;
      const q = add(
        type + ":" + t,
        p.x + Math.sin(a) * r,
        p.y + Math.cos(a) * r,
      );
      edges.push([p, q, false]);
    }
}
relax(210, true);
const axis = (k) => {
  const lo = Math.min(...pts.map((p) => p[k])),
    hi = Math.max(...pts.map((p) => p[k]));
  return (v) => +((v - lo) / (hi - lo)).toFixed(6);
};
const x = axis("x"),
  y = axis("y");
console.log(
  JSON.stringify(Object.fromEntries(pts.map((p) => [p.key, [x(p.x), y(p.y)]]))),
);
