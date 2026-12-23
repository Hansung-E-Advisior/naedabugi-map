const { nodes, links } = DATA,
  names = Object.keys(nodes),
  colleges = [...new Set(names.map((n) => nodes[n].college))];
const colors = [
  "#e7b279",
  "#93baff",
  "#ef9fc6",
  "#75e3c8",
  "#c6a3ff",
  "#ebd77a",
  "#7acfea",
];
const $ = (id) => document.getElementById(id),
  map = $("map"),
  side = $("side"),
  saved = new Set();
const color = (n) => colors[colleges.indexOf(nodes[n].college)];
const edges = [],
  near = new Map(names.map((n) => [n, []]));
for (const [i, x] of names.entries())
  for (const y of names.slice(i + 1)) {
    if (!links[x]?.[y] && !links[y]?.[x]) continue;
    edges.push([x, y]);
    near.get(x).push(y);
    near.get(y).push(x);
  }
const evidence = (x, y) =>
  [
    [x, y],
    [y, x],
  ].flatMap(([a, b]) =>
    links[a]?.[b]
      ? [{ from: a, job: links[a][b][1], page: links[a][b][2] }]
      : [],
  );
const jobs = (x, y) =>
  [
    ...new Set(
      evidence(x, y)
        .map((t) => t.job)
        .filter(Boolean),
    ),
  ].join(" / ") || "가이드북 연계 조합";
const path = ["빅데이터트랙"];
const snapshots = [];
function revisit(i) {
  const state = snapshots[i];
  path.length = snapshots.length = i + 1;
  selected = { ...state.selected };
  offset = state.offset;
  flow = state.flow;
  go(path[i], true);
}
let current = path[0],
  full = false,
  stars = false,
  zoom = 1,
  dx = 0,
  dy = 0,
  W,
  H,
  layer,
  points,
  lines,
  drag;
function el(p, tag, text, cls) {
  const a = document.createElement(tag);
  a.textContent = text;
  if (cls) a.className = cls;
  p.append(a);
  return a;
}
function button(p, text, fn, cls) {
  const b = el(p, "button", text, cls);
  b.onclick = fn;
  return b;
}
function dot(p, text, c) {
  const e = el(p, "span", text, "dot");
  e.style.setProperty("--c", c);
  return e;
}
function svg(p, tag, attrs, t) {
  const a = document.createElementNS(map.namespaceURI, tag);
  for (const [k, v] of Object.entries(attrs)) a.setAttribute(k, v);
  if (t) a.textContent = t;
  p.append(a);
  return a;
}
function go(n, keep = false) {
  if (webMode) return network.choose(n);
  if (!keep && n !== current) {
    selected = {};
    offset = 0;
  }
  if (n !== path.at(-1)) path.push(n);
  current = n;
  stars = full = false;
  $("results").hidden = true;
  $("query").value = "";
  draw();
}
function redrawSide() {
  if (webMode && !stars) return network.panel();
  side.replaceChildren();
  side.parentElement.scrollTop = 0;
  $("saved").textContent = "☆ 관심 " + saved.size;
  $("saved").setAttribute("aria-pressed", stars);
  const row = el(side, "div", "", "row");
  if (stars) {
    el(row, "h1", "관심 전공");
    button(row, "닫기", () => {
      stars = false;
      redrawSide();
    });
    if (!saved.size)
      el(side, "p", "전공을 열고 ☆ 관심을 누르면 이곳에 모아 볼 수 있어요.");
    for (const n of saved) {
      const b = button(side, "", () => go(n), "link");
      dot(b, n, color(n));
      el(b, "small", nodes[n].college);
    }
    el(side, "p", "새로고침하면 관심 목록이 비워져요.", "muted");
    return;
  }
  const v = nodes[current],
    others = near.get(current),
    prev = path.at(-2);
  dot(row, v.college, color(current));
  const star = button(
    row,
    saved.has(current) ? "★ 관심 해제" : "☆ 관심",
    () => {
      saved.has(current) ? saved.delete(current) : saved.add(current);
      redrawSide();
      $("star").focus({ preventScroll: true });
    },
  );
  star.id = "star";
  star.setAttribute("aria-pressed", saved.has(current));
  el(side, "h1", current);
  el(
    side,
    "small",
    "트랙가이드북 " + v.page + "쪽  ·  연결된 전공 " + others.length + "개",
  );
  if (flow) return flowSide(v);
  if (prev && others.includes(prev)) {
    const note = el(side, "div", "", "note");
    el(note, "strong", prev + " + " + current);
    for (const r of evidence(prev, current)) {
      el(note, "p", r.job || "연계 추천 · 세부 진로 미표기");
      el(note, "small", r.from + " 추천표 · " + r.page + "쪽");
    }
  } else
    el(
      side,
      "p",
      others.length
        ? "지도에서 점을 눌러 보세요. 두 전공을 함께 배우면 어떤 일을 할 수 있는지 보여드려요."
        : "수집한 추천표에는 연결 사례가 없어요. 전체 지도에서 다른 전공을 둘러보세요.",
      "muted",
    );
  el(side, "h2", "이런 수업이 있어요");
  const courses = el(side, "div", "");
  courses.id = "courses";
  function add(list) {
    for (const c of list)
      button(courses, c, () => openFlow(current, { courses: c }));
  }
  add(v.courses.slice(0, 4));
  if (!v.courses.length)
    el(courses, "small", "가이드북에서 확인한 수업 예시가 없어요.");
  if (v.courses.length > 4) {
    const more = button(
      courses,
      "+" + (v.courses.length - 4) + "개 더 보기",
      () => {
        more.remove();
        add(v.courses.slice(4));
      },
    );
    more.style.fontSize = "13px";
  }
  if (others.length) {
    el(side, "h2", "함께 배우면 어떤 일을 할까요?");
    for (const n of others) {
      const b = button(side, "", () => go(n), "link");
      dot(b, n, color(n));
      el(b, "small", jobs(current, n));
      b.onmouseenter = () => highlight(n);
      b.onmouseleave = () => highlight();
    }
  } else button(side, "전체 지도 보기", () => $("global").click(), "link");
}
function historyBar() {
  snapshots[path.length - 1] = { flow, selected: { ...selected }, offset };
  const bar = $("path");
  bar.replaceChildren();
  const back = button(bar, "← 이전", () => {
    revisit(path.length - 2);
  });
  back.disabled = path.length < 2;
  const start = Math.max(path.length - 3, 0);
  if (start) el(bar, "span", "…");
  for (let i = start; i < path.length; i++) {
    if (i > start) el(bar, "span", "›");
    if (i === path.length - 1) el(bar, "b", path[i]);
    else
      button(bar, path[i], () => {
        revisit(i);
      });
  }
  bar.scrollLeft = bar.scrollWidth;
}
function layout() {
  const pos = new Map();
  if (full) {
    W = 1350;
    H = 810;
    const centers = [
      [285, 149],
      [710, 139],
      [1080, 168],
      [608, 408],
      [287, 605],
      [1045, 591],
      [686, 698],
    ];
    colleges.forEach((c, i) => {
      const [x, y] = centers[i],
        list = names.filter((n) => nodes[n].college === c);
      list.forEach((n, k) => {
        let a = k * 2.4 + i * 0.3,
          r = 32 * Math.sqrt(k + 0.55);
        pos.set(n, [x + 1.33 * r * Math.cos(a), y + 0.83 * r * Math.sin(a)]);
      });
    });
    return { pos, centers };
  }
  W = 900;
  H = 560;
  const list = near.get(current);
  pos.set(current, [450, 264]);
  list.forEach((n, i) => {
    const a =
      (2 * Math.PI * i) / list.length -
      Math.PI / 2 +
      (list.length % 2 ? 0 : Math.PI / list.length);
    const x = 450 + 310 * Math.cos(a),
      y = 257 + 200 * Math.sin(a);
    pos.set(n, [x, y]);
  });
  return { pos };
}
function highlight(n) {
  const target = n && points.has(n) ? n : current;
  for (const [a, b, l] of lines) {
    const focused = target === a || target === b;
    l.setAttribute("stroke", focused ? color(target) : "#7d99bd");
    l.setAttribute(
      "stroke-opacity",
      focused ? 0.76 : full ? (n ? 0.045 : 0.18) : 0.22,
    );
    l.setAttribute("stroke-width", focused ? 2.2 : 1.4);
  }
  for (const [key, g] of points)
    g.setAttribute(
      "opacity",
      !n || key === target || near.get(target).includes(key) || key === current
        ? 1
        : 0.38,
    );
}
function hover(n, e) {
  highlight(n);
  const t = $("tip");
  t.hidden = false;
  t.replaceChildren();
  el(t, "b", n);
  el(
    t,
    "div",
    near.get(current).includes(n)
      ? jobs(current, n)
      : nodes[n].college + " · 연결 " + near.get(n).length + "개",
  );
  if (nodes[n].courses.length)
    el(t, "small", "수업 예시 · " + nodes[n].courses[0]);
  const rect = t.parentElement.getBoundingClientRect(),
    x = e.clientX - rect.left,
    y = e.clientY - rect.top;
  t.style.left = Math.max(5, Math.min(rect.width - 258, x + 17)) + "px";
  t.style.top = (y > rect.height / 2 ? y - t.offsetHeight - 22 : y + 24) + "px";
}
function clearTip() {
  if (webMode) {
    $("tip").hidden = true;
    return;
  }
  $("tip").hidden = true;
  highlight();
}
function draw() {
  document.body.classList.toggle("network", webMode);
  $("web").setAttribute("aria-pressed", webMode);
  if (webMode) return network.draw();
  $("flow").setAttribute("aria-pressed", flow);
  $("local").setAttribute("aria-pressed", !full && !flow);
  $("global").setAttribute("aria-pressed", full);
  if (flow) return drawFlow();
  const { pos, centers } = layout();
  $("tip").hidden = true;
  map.replaceChildren();
  points = new Map();
  lines = [];
  map.setAttribute("viewBox", "0 0 " + W + " " + H);
  layer = svg(map, "g", {});
  zoom = 1;
  dx = dy = 0;
  transform();
  for (const [a, b] of edges) {
    if (!pos.has(a) || !pos.has(b)) continue;
    const [x, y] = pos.get(a),
      [u, v] = pos.get(b),
      main = a === current || b === current;
    const k = full ? 0.09 : main ? 0.065 : 0.23;
    const l = svg(layer, "path", {
      d:
        "M" +
        x +
        " " +
        y +
        " Q" +
        ((x + u) / 2 + k * (y - v)) +
        " " +
        ((y + v) / 2 + k * (u - x)) +
        " " +
        u +
        " " +
        v,
      fill: "none",
      "stroke-dasharray": !full && !main ? "5 7" : "none",
    });
    lines.push([a, b, l]);
  }
  if (centers)
    centers.forEach(([x, y], i) =>
      svg(
        layer,
        "text",
        {
          x,
          y: y + 110,
          fill: colors[i],
          "font-size": 21,
          "font-weight": 650,
          "text-anchor": "middle",
          "paint-order": "stroke",
          stroke: "#101923",
          "stroke-width": 6,
        },
        colleges[i],
      ),
    );
  for (const [n, [x, y]] of pos) {
    const active = n === current,
      c = color(n),
      r = full ? (active ? 17 : 10) : active ? 31 : 14;
    const g = svg(layer, "g", {
      class: "node",
      transform: "translate(" + x + " " + y + ")",
      tabindex: 0,
      role: "button",
      "aria-label": n,
      "aria-pressed": active,
    });
    points.set(n, g);
    svg(g, "circle", {
      r: r + 9,
      fill: c,
      "fill-opacity": 0.12,
      "stroke-opacity": 0.65,
      stroke: active ? c : "none",
      class: "halo",
    });
    svg(g, "circle", { r, fill: c, stroke: "#101923", "stroke-width": 2 });
    if (active && !full) {
      svg(g, "path", {
        d: "M-12 6 L0 -10 L12 6 M-12 6 H12",
        stroke: "#15403d",
        "stroke-width": 2,
        fill: "none",
      });
      for (const [cx, cy] of [
        [-12, 6],
        [0, -10],
        [12, 6],
      ])
        svg(g, "circle", { cx, cy, r: 4, fill: "#15403d" });
    }
    if (!full) {
      const label = n.replace(/트랙$/, "");
      const size = active ? 24 : 18;
      svg(
        g,
        "text",
        { y: r + 31, "text-anchor": "middle", "font-size": size },
        label,
      );
      if (active)
        svg(
          g,
          "text",
          {
            y: 93,
            "font-size": 16,
            "text-anchor": "middle",
            style: "fill:#b0c1d3;font-weight:400",
          },
          near.get(n).length + "개 전공과 연결",
        );
    }
    g.onpointermove = (e) => {
      if (!drag) hover(n, e);
    };
    g.onpointerleave = clearTip;
    g.onfocus = () => {
      const b = g.getBoundingClientRect();
      hover(n, { clientX: b.x + b.width / 2, clientY: b.y });
    };
    g.onblur = clearTip;
    g.onclick = () => {
      if (!moved) go(n);
    };
    g.onkeydown = (e) => {
      if (["Enter", " "].includes(e.key)) {
        e.preventDefault();
        go(n);
        $("local").focus();
      }
    };
  }
  if (pos.size === 1)
    svg(
      layer,
      "text",
      {
        x: 450,
        y: 416,
        fill: "#bdcbda",
        "font-size": 18,
        "text-anchor": "middle",
      },
      "이 전공의 연계 사례는 아직 없어요.",
    );
  highlight();
  $("legend").replaceChildren();
  colleges.forEach((c, i) => {
    if ([...pos.keys()].some((n) => nodes[n].college === c))
      dot($("legend"), c, colors[i]);
  });
  $("local").setAttribute("aria-pressed", !full);
  $("global").setAttribute("aria-pressed", full);
  $("prompt").textContent = full
    ? "점에 마우스를 올려 전공을 확인하세요."
    : "어디서 시작할까요?";
  historyBar();
  redrawSide();
}
function transform() {
  if (webMode) return network.transform();
  layer.setAttribute(
    "transform",
    "translate(" + dx + " " + dy + ") scale(" + zoom + ")",
  );
  $("scale").textContent = Math.round(zoom * 100) + "%";
  $("plus").disabled = zoom >= 4;
  $("minus").disabled = zoom <= 0.5;
}
function scaleBy(f, x = W / 2, y = H / 2) {
  const z = Math.min(webMode ? 9 : 4, Math.max(0.5, zoom * f));
  dx = x - ((x - dx) * z) / zoom;
  dy = y - ((y - dy) * z) / zoom;
  zoom = z;
  transform();
  clearTip();
}
const at = (e) =>
  new DOMPoint(e.clientX, e.clientY).matrixTransform(
    map.getScreenCTM().inverse(),
  );
let moved = false;
map.onwheel = (e) => {
  e.preventDefault();
  const p = at(e);
  scaleBy(Math.exp(-e.deltaY * 0.002), p.x, p.y);
};
map.onpointerdown = (e) => {
  if (e.button !== 0) return;
  drag = { p: at(e), dx, dy };
  moved = false;
};
map.onpointermove = (e) => {
  if (!drag) return;
  const p = at(e),
    x = p.x - drag.p.x,
    y = p.y - drag.p.y;
  if (!moved && Math.hypot(x, y) < 5) return;
  if (!moved) {
    map.setPointerCapture(e.pointerId);
    moved = true;
    clearTip();
  }
  dx = drag.dx + x;
  dy = drag.dy + y;
  transform();
};
window.onpointerup = window.onpointercancel = () => {
  drag = null;
};
$("minus").onclick = () => scaleBy(0.8);
$("plus").onclick = () => scaleBy(1.25);
$("fit").onclick = () => {
  dx = dy = 0;
  zoom = 1;
  transform();
};
$("saved").onclick = () => {
  stars = !stars;
  redrawSide();
};
for (const id of ["flow", "local", "global"])
  $(id).onclick = () => {
    stars = false;
    webMode = false;
    flow = id === "flow";
    full = id === "global";
    draw();
  };
for (const b of document.querySelectorAll("[data-start]"))
  b.onclick = () => openFlow(b.dataset.start);
const norm = (s) => s.toLowerCase().replace(/[\s·/]/g, "");
function search() {
  const q = norm($("query").value),
    r = $("results");
  r.hidden = false;
  r.replaceChildren();
  const rows = [];
  for (const n of names) {
    if (norm(n).includes(q) || norm(nodes[n].college).includes(q))
      rows.push({
        t: n,
        rank: norm(n) === q ? 0 : 1,
        c: color(n),
        label: "전공 · " + nodes[n].college,
        fn: () => openFlow(n),
      });
    else if (q) {
      const peer = near.get(n).find((x) => norm(jobs(n, x)).includes(q));
      if (peer)
        rows.push({
          t: n,
          rank: 4,
          c: color(n),
          label: "조합 진로 · " + jobs(n, peer),
          fn: () => {
            flow = false;
            go(peer);
            go(n);
          },
        });
    }
  }
  if (q)
    for (const k in kinds)
      for (const [t, ns] of indexes[k]) {
        if (norm(t).includes(q))
          rows.push({
            t,
            rank: norm(t) === q ? 0 : 2,
            c: palette[k],
            label: kinds[k] + " · " + ns.join(" · "),
            fn: () =>
              openFlow(ns.includes(current) ? current : ns[0], { [k]: t }),
          });
      }
  rows.sort((a, b) => a.rank - b.rank);
  if (!rows.length)
    el(r, "p", "검색 결과가 없어요. 디자인, 웹, 경영처럼 짧게 검색해 보세요.");
  for (const row of rows) {
    const b = button(r, "", row.fn);
    dot(b, row.t, row.c);
    el(b, "small", row.label);
  }
}
$("query").onfocus = $("query").oninput = $("query").onclick = search;
$("lookup").onkeydown = (e) => {
  const r = $("results"),
    items = Array.from(r.children),
    i = items.indexOf(e.target);
  if (e.key === "Escape") {
    r.hidden = true;
    $("query").blur();
    $("local").focus();
  }
  if (e.key === "Enter" && i < 0 && !r.hidden)
    r.querySelector("button")?.click();
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault();
    if (r.hidden) search();
    (items[i + (e.key === "ArrowDown" ? 1 : -1)] || $("query")).focus();
  }
};
for (const ev of ["pointerdown", "focusin"])
  document.addEventListener(ev, (e) => {
    if (!$("lookup").contains(e.target)) $("results").hidden = true;
  });
$("stats").textContent =
  names.length +
  "개 전공 · " +
  Object.values(links).reduce((s, d) => s + Object.keys(d).length, 0) +
  "개 추천 사례 · " +
  edges.length +
  "개 연결";

// A course and a career can share a major. No direct prerequisite edge is implied.
const kinds = { courses: "교과목", jobs: "진로" },
  palette = { courses: "#89bfff", jobs: "#ffc780" };
const indexes = { courses: new Map(), jobs: new Map() };
for (const k in kinds)
  for (const n of names)
    for (const value of nodes[n][k]) {
      const idx = indexes[k];
      if (!idx.has(value)) idx.set(value, []);
      idx.get(value).push(n);
    }
let flow = true,
  selected = {},
  offset = 0;
const batch = 6;
function openFlow(n, choices = {}) {
  if (webMode) {
    const k = Object.keys(choices)[0];
    return network.choose(k ? k + ":" + choices[k] : n);
  }
  flow = true;
  selected = { ...choices };
  offset =
    Math.max(0, Math.floor(nodes[n].courses.indexOf(choices.courses) / batch)) *
    batch;
  go(n, true);
}
function selectItem(k, t) {
  const next = { ...selected };
  if (next[k] === t) delete next[k];
  else next[k] = t;
  const page = offset;
  selected = next;
  if (k === "courses" && next.courses)
    offset = Math.floor(nodes[current].courses.indexOf(t) / batch) * batch;
  else offset = page;
  stars = false;
  draw();
}
function flowSide(v) {
  const note = el(side, "div", "", "note");
  el(
    note,
    "strong",
    selected.courses || selected.jobs
      ? "내가 고른 연결"
      : "수업과 진로를 하나씩 골라 보세요",
  );
  if (selected.courses) el(note, "p", "교과목 · " + selected.courses);
  if (selected.jobs) el(note, "p", "진로 · " + selected.jobs);
  el(
    note,
    "small",
    selected.courses && selected.jobs
      ? "가이드북에서 같은 전공에 소개한 예시예요. 해당 직업의 필수 수업을 뜻하지 않아요."
      : selected.jobs
        ? "왼쪽에서 이 전공의 수업을 골라 함께 살펴보세요."
        : selected.courses
          ? "오른쪽에서 이 전공의 진로 예시를 하나 골라 보세요."
          : "파란색은 이 전공의 수업, 노란색은 졸업 후 진로 예시예요.",
  );
  if (!v.jobs.length)
    note.lastChild.textContent =
      "자기설계전공은 학생이 설계한 조합에 따라 진로가 달라져요.";
  if (selected.courses || selected.jobs)
    button(note, "선택 지우기", () => openFlow(current));
  if (v.faculty)
    el(
      side,
      "p",
      "이 전공은 교수진 소개에 나온 교과 예시만 표시해요.",
      "muted",
    );
  for (const k in kinds) {
    const t = selected[k];
    if (!t) continue;
    el(side, "h2", t);
    el(
      side,
      "small",
      (k === "courses"
        ? v.faculty
          ? "교수진 교과 예시"
          : "교과목 표기"
        : "졸업 후 진로") +
        " · 트랙가이드북 " +
        (k === "courses" ? v.coursePages[t] : v.page) +
        "쪽",
    );
    const other = indexes[k].get(t).filter((x) => x !== current);
    if (other.length) {
      el(side, "p", "같은 이름이 나오는 다른 전공", "muted");
      for (const n of other) {
        const b = button(side, "", () => openFlow(n, { [k]: t }), "link");
        dot(b, n, color(n));
        el(b, "small", nodes[n].college);
      }
    } else el(side, "p", "현재 수집한 예시에서는 이 전공에만 나와요.", "muted");
  }
  if (!selected.courses && !selected.jobs) {
    el(side, "h2", "다른 전공도 연결해 보기");
    for (const k in kinds) {
      const common = v[k].filter((t) => indexes[k].get(t).length > 1);
      const list = common.length
        ? common
        : [k === "jobs" ? "AI 엔지니어" : "데이터시각화"];
      for (const t of list.slice(0, 2)) {
        const ns = indexes[k].get(t);
        const b = button(
          side,
          "",
          () => openFlow(ns.includes(current) ? current : ns[0], { [k]: t }),
          "link",
        );
        dot(b, kinds[k] + " · " + t, palette[k]);
        el(b, "small", ns.join(" · "));
      }
    }
  }
  el(side, "h2", "이 전공에서 더 탐색하기");
  if (near.get(current).length)
    button(
      side,
      "연결된 전공 " + near.get(current).length + "개 보기",
      () => $("local").click(),
      "switch",
    );
  else button(side, "전체 지도 보기", () => $("global").click(), "switch");
  if (v.courses.length > batch) {
    const box = el(side, "details", "");
    el(box, "summary", "전체 교과목 " + v.courses.length + "개");
    for (const t of v.courses)
      button(box, t, () => selectItem("courses", t), "link");
  }
}
function drawFlow() {
  W = 980;
  H = 580;
  map.setAttribute("viewBox", "0 0 980 580");
  map.replaceChildren();
  $("tip").hidden = true;
  points = new Map();
  lines = [];
  layer = svg(map, "g", {});
  zoom = 1;
  dx = dy = 0;
  transform();
  const v = nodes[current];
  function label(x, y, t, fill, size = 17, weight = 600, p = layer) {
    return svg(
      p,
      "text",
      {
        x,
        y,
        fill,
        "text-anchor": "middle",
        "font-size": size,
        "font-weight": weight,
      },
      t,
    );
  }
  function wrap(g, x, y, t, width, fill, size = 17) {
    const line = label(x, y + 6, t, fill, size, 600, g);
    if (line.getComputedTextLength() <= width) return;
    const i = Math.ceil(t.length / 2),
      a = line;
    a.textContent = t.slice(0, i);
    a.setAttribute("y", y - 4);
    const b = label(x, y + 17, t.slice(i), fill, size, 600, g);
    for (const l of [a, b])
      if (l.getComputedTextLength() > width) {
        l.setAttribute("textLength", width);
        l.setAttribute("lengthAdjust", "spacingAndGlyphs");
      }
  }
  function action(g, t, fn) {
    g.setAttribute("role", "button");
    g.setAttribute("tabindex", "0");
    g.setAttribute("aria-label", t);
    g.onclick = () => {
      if (!moved) fn();
    };
    g.onkeydown = (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        fn();
        $("flow").focus();
      }
    };
  }
  const wires = svg(layer, "g", {}),
    items = svg(layer, "g", {});
  for (const k in kinds) {
    const left = k === "courses",
      x = left ? 157 : 823,
      col = palette[k],
      arr = left ? v.courses.slice(offset, offset + batch) : v.jobs;
    label(
      x,
      40,
      (left && v.faculty ? "교수진 예시" : kinds[k]) + "  " + v[k].length,
      col,
      19,
    );
    if (!arr.length) label(x, 290, "정해진 진로 예시 없음", "#a6b4c7", 16);
    arr.forEach((t, i) => {
      const y = 284 + (i - (arr.length - 1) / 2) * 79,
        end = left ? 290 : 690,
        start = left ? 420 : 560,
        on = selected[k] === t;
      const wire = svg(wires, "path", {
        d:
          "M" +
          start +
          " 284 C490 " +
          284 +
          " " +
          (left ? 348 : 632) +
          " " +
          y +
          " " +
          end +
          " " +
          y,
        stroke: col,
        "stroke-width": on ? 4 : 1.8,
        fill: "none",
        opacity: on ? 1 : 0.42,
      });
      const g = svg(items, "g", { class: "choice", "aria-pressed": on });
      action(g, t, () => selectItem(k, t));
      svg(g, "rect", {
        x: x - 133,
        y: y - 30,
        width: 266,
        height: 60,
        rx: 12,
        fill: on ? col : "#192635",
        stroke: col,
        "stroke-opacity": on ? 1 : 0.43,
      });
      svg(g, "circle", { cx: end, cy: y, r: 5, fill: col });
      wrap(g, x, y, t, 238, on ? "#0e151f" : "#eff5fa");
      g.onmouseenter = g.onfocus = () => wire.setAttribute("opacity", 1);
      g.onmouseleave = g.onblur = () =>
        wire.setAttribute("opacity", on ? 1 : 0.42);
    });
  }
  const hub = svg(layer, "g", { class: "choice" });
  action(hub, current + " 주변 전공 보기", () => $("local").click());
  svg(hub, "circle", {
    cx: 490,
    cy: 284,
    r: 112,
    fill: "#80e5ce",
    "fill-opacity": 0.08,
    stroke: "#80e5ce",
    "stroke-opacity": 0.22,
  });
  svg(hub, "circle", {
    cx: 490,
    cy: 284,
    r: 99,
    fill: "#153a3b",
    stroke: "#80e5ce",
    "stroke-width": 2,
  });
  label(490, 240, "전공", "#80e5ce", 16, 600, hub);
  wrap(hub, 490, 284, current, 175, "#f7fffe", 21);
  label(490, 337, "주변 전공 보기 ↗", "#b4e9de", 15, 500, hub);
  const legend = $("legend");
  legend.replaceChildren();
  if (v.courses.length > batch) {
    const change = (by) => {
      offset += by;
      drawFlow();
    };
    button(legend, "← 이전 수업", () => change(-batch)).disabled = !offset;
    el(
      legend,
      "span",
      offset +
        1 +
        "–" +
        Math.min(v.courses.length, offset + batch) +
        " / " +
        v.courses.length,
    );
    button(legend, "다음 수업 →", () => change(batch)).disabled =
      offset + batch >= v.courses.length;
  } else el(legend, "span", "한 전공에서 소개한 교과목과 진로 예시입니다.");
  $("prompt").textContent = "다른 주제로 시작하기";
  historyBar();
  redrawSide();
}

$("stats").textContent +=
  " · 교과목명 " +
  indexes.courses.size +
  "개 · 진로 예시 " +
  indexes.jobs.size +
  "개";
let webMode = true;
/*NETWORK*/
draw();
