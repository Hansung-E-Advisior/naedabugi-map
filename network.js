const network = (() => {
  const positions = DATA.positions;
  const hues = { major: "#75e5c8", courses: "#85b9ff", jobs: "#ffc173" },
    titles = { major: "전공", ...kinds };
  const vertices = new Map(),
    wires = [],
    trail = ["빅데이터트랙"];
  let pick = trail[0],
    focus = false,
    labelLayer,
    visible,
    active,
    hovered = null,
    frame = 0;
  function add(id, type, name) {
    vertices.set(id, {
      id,
      type,
      name,
      neighbors: new Set(),
      c: hues[type],
      pos: positions[id],
    });
  }
  function connect(a, b) {
    const x = vertices.get(a),
      y = vertices.get(b);
    x.neighbors.add(y);
    y.neighbors.add(x);
    wires.push({ x, y });
  }
  for (const n of names) add(n, "major", n);
  for (const [x, y] of edges) connect(x, y);
  for (const k in kinds)
    for (const [t, ns] of indexes[k]) {
      const id = k + ":" + t;
      add(id, k, t);
      for (const n of ns) connect(n, id);
    }
  const all = [...vertices.values()],
    isMajor = (v) => v.type === "major";
  function neighborhood(v) {
    const group = new Set([v, ...v.neighbors]);
    if (!isMajor(v))
      for (const m of v.neighbors)
        for (const leaf of m.neighbors) if (!isMajor(leaf)) group.add(leaf);
    return group;
  }
  function choose(id, back = false) {
    const v = vertices.get(id);
    if (!v) return;
    if (!back && id !== pick) trail.push(id);
    pick = id;
    const n = isMajor(v)
      ? id
      : [...v.neighbors].find((m) => m.id === current)?.id ||
        [...v.neighbors][0].id;
    current = n;
    selected = isMajor(v) ? {} : { [v.type]: v.name };
    offset =
      Math.max(
        0,
        Math.floor(nodes[n].courses.indexOf(selected.courses) / batch),
      ) * batch;
    if (path.at(-1) !== n) path.push(n);
    snapshots[path.length - 1] = {
      flow: true,
      selected: { ...selected },
      offset,
    };
    stars = false;
    $("results").hidden = true;
    $("query").value = "";
    if (
      !focus &&
      v.x != null &&
      (v.x * zoom + dx < 45 ||
        v.x * zoom + dx > W - 45 ||
        v.y * zoom + dy < 35 ||
        v.y * zoom + dy > H - 35)
    ) {
      dx = W / 2 - v.x * zoom;
      dy = H / 2 - v.y * zoom;
    }
    draw(false);
  }
  function panel() {
    const v = vertices.get(pick);
    side.replaceChildren();
    side.parentElement.scrollTop = 0;
    $("saved").textContent = "☆ 관심 " + saved.size;
    $("saved").setAttribute("aria-pressed", false);
    const head = el(side, "div", "", "row");
    dot(
      head,
      titles[v.type] + (isMajor(v) ? " · " + nodes[pick].college : ""),
      v.c,
    );
    if (isMajor(v)) {
      const b = button(head, saved.has(pick) ? "★ 관심 해제" : "☆ 관심", () => {
        if (saved.has(pick)) saved.delete(pick);
        else saved.add(pick);
        panel();
      });
      b.id = "star";
      b.setAttribute("aria-pressed", saved.has(pick));
    }
    el(side, "h1", v.name);
    if (isMajor(v)) {
      const d = nodes[pick];
      el(
        side,
        "small",
        "트랙가이드북 " + d.page + "쪽 · " + v.neighbors.size + "개 연결",
      );
      if (d.faculty)
        el(side, "p", "교과목은 교수진 소개에 있는 예시예요.", "muted");
    } else
      el(
        side,
        "small",
        "가이드북에 같은 이름이 나온 전공 " + v.neighbors.size + "개",
      );
    const prev = vertices.get(trail.at(-2));
    if (prev && prev.neighbors.has(v)) {
      const box = el(side, "div", "", "note");
      el(box, "strong", prev.name + " ↔ " + v.name);
      if (isMajor(v) && isMajor(prev))
        for (const e of evidence(prev.id, pick)) {
          el(box, "p", e.job || "전공 연계 사례");
          el(box, "small", e.from + " 추천표 · " + e.page + "쪽");
        }
      else {
        const m = isMajor(v) ? v : prev,
          t = isMajor(v) ? prev : v;
        el(box, "small", source(m, t));
      }
    } else
      el(
        side,
        "p",
        isMajor(v)
          ? "파란 점은 수업, 노란 점은 진로예요. 점을 누르면 그 항목을 소개한 다른 전공도 찾을 수 있어요."
          : "연결된 전공을 눌러 수업과 진로를 함께 살펴보세요.",
        "muted",
      );
    function source(m, t) {
      const d = nodes[m.name];
      return t.type === "jobs"
        ? "졸업 후 진로 · " + d.page + "쪽"
        : (d.faculty ? "교수진 교과 예시" : "교과목 표기") +
            " · " +
            d.coursePages[t.name] +
            "쪽";
    }
    function group(title, list, open = true) {
      if (!list.length) return;
      const box = el(side, "details", "", "netBlock");
      box.open = open;
      const caption = el(box, "summary", title + " ");
      el(caption, "span", list.length + "개");
      for (const x of list) {
        const b = button(
          box,
          "",
          () => choose(x.id),
          "netRow" + (!isMajor(v) && isMajor(x) ? " sourced" : ""),
        );
        dot(b, x.name, x.c);
        if (!isMajor(v) && isMajor(x)) {
          b.style.display = "block";
          el(b, "small", source(x, v));
        }
        if (!isMajor(x) && x.neighbors.size > 1)
          el(b, "small", x.neighbors.size + "개 전공");
        b.onmouseenter = () => peek(x);
        b.onmouseleave = () => peek(null);
      }
    }
    const adjacent = [...v.neighbors];
    if (isMajor(v)) {
      group(
        "진로 예시",
        adjacent.filter((x) => x.type === "jobs"),
      );
      group(
        "교과목",
        adjacent.filter((x) => x.type === "courses"),
      );
      group("연계 전공", adjacent.filter(isMajor));
    } else {
      group("연결된 전공", adjacent);
      const other = v.type === "jobs" ? "courses" : "jobs";
      for (const m of adjacent)
        group(
          m.name + "의 " + titles[other],
          [...m.neighbors].filter((x) => x.type === other),
        );
    }
    el(
      side,
      "p",
      "수업과 진로는 전공을 통해 연결돼요. 특정 직업의 필수 수업을 뜻하지 않아요.",
      "muted",
    );
  }
  function draw(reset = true) {
    if (reset) {
      zoom = 1;
      dx = dy = 0;
    }
    hovered = null;
    map.replaceChildren();
    $("tip").hidden = true;
    const target = vertices.get(pick);
    if (reset && current !== pick && !(selected[target.type] === target.name)) {
      pick = selected.jobs
        ? "jobs:" + selected.jobs
        : selected.courses
          ? "courses:" + selected.courses
          : current;
      if (trail.at(-1) !== pick) trail.push(pick);
    }
    const v = vertices.get(pick);
    active = neighborhood(v);
    visible = focus ? [...active] : all;
    for (const id of ["flow", "global", "local"])
      $(id).setAttribute("aria-pressed", false);
    const bar = $("path");
    bar.replaceChildren();
    button(bar, "← 이전", () => {
      trail.pop();
      choose(trail.at(-1), true);
    }).disabled = trail.length < 2;
    button(
      bar,
      focus ? "모든 연결 보기" : "선택 주변만 보기",
      () => {
        focus = !focus;
        draw();
      },
      "focusSwitch",
    );
    const legend = $("legend");
    legend.replaceChildren();
    for (const type of Object.keys(titles)) {
      const chip = el(
        legend,
        "span",
        titles[type] + " " + visible.filter((a) => a.type === type).length,
        "netKey",
      );
      chip.style.setProperty("--c", hues[type]);
    }
    W = map.clientWidth || 900;
    H = map.clientHeight || 600;
    map.setAttribute("viewBox", "0 0 " + W + " " + H);
    layer = svg(map, "g", {});
    const strands = svg(layer, "g", { "pointer-events": "none" }),
      dots = svg(layer, "g", {});
    labelLayer = svg(map, "g", { "pointer-events": "none" });
    const visibleSet = new Set(visible);
    const cx = W / 2,
      cy = H / 2;
    const ox = 38 + v.pos[0] * (W - 76),
      oy = 30 + v.pos[1] * (H - 60);
    // Expand dense neighborhoods while keeping every node inside the viewport.
    const spread = Math.min(96, W * 0.1, H * 0.16);

    visible.forEach((p, i) => {
      let [x, y] = p.pos;
      p.x = 38 + x * (W - 76);
      p.y = 30 + y * (H - 60);
      if (!focus) {
        const a = p.x - ox,
          b = p.y - oy,
          r = Math.hypot(a, b) || 1;
        const fraction = Math.max(
          Math.abs(a) / (a < 0 ? ox - 18 : W - ox - 18),
          Math.abs(b) / (b < 0 ? oy - 18 : H - oy - 18),
        );
        const scale =
          1 +
          (spread *
            (1 - Math.exp(-r / 24)) *
            Math.exp(-r / 150) *
            (1 - fraction)) /
            r;
        p.x = ox + a * scale;
        p.y = oy + b * scale;
      }
      if (focus) {
        if (!i) {
          p.x = cx;
          p.y = cy;
        } else {
          const n = visible.length - 1,
            inner = n > 17 ? Math.round(n * 0.38) : 0;
          const small = i <= inner,
            count = small ? inner : n - inner;
          const angle =
            (2 * Math.PI * (i - 1 - (small ? 0 : inner))) / count +
            (small ? 0.12 : 0);
          const r = small ? 0.53 : 1;
          p.x = cx + Math.max(90, cx - 115) * Math.cos(angle) * r;
          p.y = cy + (cy - 58) * Math.sin(angle) * r;
        }
      }
    });
    for (const edge of wires) {
      const { x, y } = edge;
      edge.el = null;
      if (!visibleSet.has(x) || !visibleSet.has(y)) continue;
      edge.el = svg(strands, "line", {
        x1: x.x,
        y1: x.y,
        x2: y.x,
        y2: y.y,
        "vector-effect": "non-scaling-stroke",
      });
    }
    for (const p of visible) {
      const g = svg(dots, "g", {
        class: "vertex",
        role: "button",
        tabindex: p === v ? 0 : -1,
        "aria-label": titles[p.type] + " " + p.name,
        "aria-pressed": p === v,
        transform: "translate(" + p.x + " " + p.y + ")",
      });
      p.g = g;
      p.size =
        p === v
          ? 10
          : isMajor(p)
            ? 5.7 + p.neighbors.size * 0.095
            : active.has(p)
              ? 5.5
              : p.neighbors.size > 1
                ? 4.7
                : 3.35;
      if (focus) p.size *= 1.28;
      if (p === v)
        svg(g, "circle", {
          r: p.size + 6,
          fill: p.c,
          "fill-opacity": 0.22,
          stroke: p.c,
          "stroke-width": 1.5,
        });
      svg(g, "circle", { r: Math.max(p.size, 6), fill: "transparent" });
      svg(g, "circle", {
        r: p.size,
        fill: p.c,
        stroke: "#0d151f",
        "stroke-width": 1.1,
      });
      g.onpointerenter = (e) => {
        if (!drag) {
          peek(p);
          tooltip(p, e);
        }
      };
      g.onpointerleave = () => {
        peek(null);
        $("tip").hidden = true;
      };
      g.onclick = () => {
        if (!moved) choose(p.id);
      };
      g.onkeydown = (e) => {
        if (["Enter", " "].includes(e.key)) {
          e.preventDefault();
          choose(p.id);
        }
      };
    }
    if (
      !focus &&
      (v.x * zoom + dx < 25 ||
        v.x * zoom + dx > W - 25 ||
        v.y * zoom + dy < 24 ||
        v.y * zoom + dy > H - 24)
    ) {
      dx = W / 2 - v.x * zoom;
      dy = H / 2 - v.y * zoom;
    }
    paint(v);
    transform();
    panel();
  }
  function tooltip(p, e) {
    const t = $("tip");
    t.replaceChildren();
    t.hidden = false;
    el(t, "b", p.name).style.color = p.c;
    el(
      t,
      "small",
      isMajor(p)
        ? nodes[p.name].college
        : titles[p.type] +
            " · " +
            [...p.neighbors].map((m) => m.name).join(", "),
    );
    const rect = t.parentElement.getBoundingClientRect();
    t.style.left =
      Math.max(5, Math.min(rect.width - 255, e.clientX - rect.x + 16)) + "px";
    t.style.top =
      (e.clientY - rect.y > rect.height / 2
        ? e.clientY - rect.y - t.offsetHeight - 12
        : e.clientY - rect.y + 19) + "px";
  }
  function peek(p) {
    if (hovered === p) return;
    hovered = p;
    paint(p || vertices.get(pick));
    labels();
  }
  function paint(v) {
    const highlight = hovered ? neighborhood(v) : active;
    for (const p of visible)
      p.g.setAttribute(
        "opacity",
        highlight.has(p) || p.id === pick
          ? 1
          : hovered
            ? 0.28
            : isMajor(p)
              ? 0.89
              : 0.7,
      );
    for (const { x, y, el: l } of wires) {
      if (!l) continue;
      const primary = x === v || y === v,
        via = highlight.has(x) && highlight.has(y);
      l.setAttribute(
        "stroke",
        primary ? (isMajor(y) ? x.c : y.c) : via ? "#89b9ce" : "#8096b3",
      );
      l.setAttribute(
        "opacity",
        primary ? 0.98 : via ? 0.58 : hovered ? 0.09 : isMajor(y) ? 0.24 : 0.39,
      );
      l.setAttribute("stroke-width", primary ? 1.85 : via ? 1.25 : 0.85);
    }
  }
  const ctx = document.createElement("canvas").getContext("2d");
  function labels() {
    if (!webMode || !labelLayer) return;
    labelLayer.replaceChildren();
    const chosen = vertices.get(pick),
      targets = hovered ? [hovered, ...hovered.neighbors] : [];
    const order = new Set([
      ...targets,
      chosen,
      ...[...active].filter((t) => !isMajor(t)),
      ...active,
      ...visible.filter(isMajor),
      ...visible,
    ]);
    const boxes = [],
      circles = visible.map((p) => ({
        p,
        x: p.x * zoom + dx,
        y: p.y * zoom + dy,
        r: p.size * zoom + 1,
      }));
    let count = 0;
    for (const p of order) {
      const important = active.has(p) || targets.includes(p),
        hot = p === chosen || p === hovered;
      if (
        !important &&
        ((!isMajor(p) && zoom < 1.65) ||
          count >
            Math.max(14, Math.floor((W * H) / 30500)) * Math.min(zoom, 2.5))
      )
        continue;
      const x = p.x * zoom + dx,
        y = p.y * zoom + dy;
      if (x < 0 || y < 0 || x > W || y > H) continue;
      const font = hot ? 16 : important ? 13 : 12;
      ctx.font = "600 " + font + "px system-ui";
      const name = p.name.replace(/트랙$/, ""),
        w = ctx.measureText(name).width + 10,
        h = font + 7,
        r = p.size * zoom + (hot ? 10 : 4);
      for (const [u, v] of [
        [x - w / 2, y + r],
        [x - w / 2, y - r - h],
        [x + r, y - h / 2],
        [x - w - r, y - h / 2],
        [x + r, y + r],
        [x - w - r, y - r - h],
      ]) {
        if (
          u < 2 ||
          v < 1 ||
          u + w >= W ||
          v + h >= H ||
          boxes.some(
            (b) => u < b.u + b.w && u + w > b.u && v < b.v + b.h && v + h > b.v,
          )
        )
          continue;
        if (
          !hot &&
          circles.some(
            (c) =>
              (!important || isMajor(c.p) || active.has(c.p)) &&
              c.x + c.r > u &&
              c.x - c.r < u + w &&
              c.y + c.r > v &&
              c.y - c.r < v + h,
          )
        )
          continue;
        const text = svg(
          labelLayer,
          "text",
          {
            class: "netLabel",
            x: u + w / 2,
            y: v + font + 1,
            "text-anchor": "middle",
            "font-size": font,
            "font-weight": hot ? 750 : 600,
            fill: important ? p.c : "#b3c4cf",
          },
          name,
        );
        text.onclick = () => {
          if (!moved) choose(p.id);
        };
        boxes.push({ u, v, w, h });
        count++;
        break;
      }
    }
  }
  function transform() {
    layer.setAttribute(
      "transform",
      "translate(" + dx + " " + dy + ") scale(" + zoom + ")",
    );
    $("scale").textContent = Math.round(zoom * 100) + "%";
    $("plus").disabled = zoom >= 9;
    $("minus").disabled = zoom <= 0.5;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(labels);
  }
  $("web").onclick = () => {
    webMode = true;
    stars = false;
    document.body.classList.add("network");
    $("web").setAttribute("aria-pressed", true);
    draw();
  };
  let timer;
  new ResizeObserver(() => {
    if (
      webMode &&
      (Math.abs(map.clientWidth - W) > 1 || Math.abs(map.clientHeight - H) > 1)
    ) {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (webMode) draw(false);
      }, 60);
    }
  }).observe(map);
  return { choose, panel, draw, transform };
})();
