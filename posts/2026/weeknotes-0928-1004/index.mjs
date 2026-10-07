import * as d3 from "npm:d3-selection";

/**
 * Draws a year calendar into an <svg>: 12 months laid out as 3 rows of 4,
 * each month a 7-column (Mon–Sun) by 5-row grid of days. Days between
 * `start` and `end` (inclusive, "YYYY-MM-DD") are highlighted and pulse;
 * days after `end` are drawn fainter.
 * A month's 6th week, if any, wraps into the empty cells of its first row.
 * Redraws whenever the parent element's width changes.
 */
export function calendarHero(svg, { start, end }) {
  let lastWidth = null;
  new ResizeObserver(() => {
    const width = svg.parentElement.clientWidth;
    if (width === lastWidth) return;
    lastWidth = width;
    d3.select(svg).selectAll("*").remove();
    drawCalendar(svg, width, { start, end });
  }).observe(svg.parentElement);
}

function drawCalendar(svg, width, { start, end }) {
  const height = ((width * 9) / 16 / 2) * 1.5;
  svg.setAttribute("width", width);
  svg.setAttribute("height", height);

  d3.select(svg).append("style").text(`
    /* 9s loop: three blinks, each 1.5s up then 0.75s down; last down is 3s. */
    @keyframes calendar-pulse {
      0%, 25%, 50%, 100% { fill-opacity: 0.35; }
      16.667%, 41.667%, 66.667% { fill-opacity: 1; }
    }
    .cell.highlight { animation: calendar-pulse 9s ease-in-out infinite; }
  `);

  d3.select(svg)
    .append("rect")
    .attr("width", width)
    .attr("height", height)
    .attr("fill", "var(--svg-bg)");

  const parse = (s) => {
    const [y, m, d] = s.split("-").map(Number);
    return Date.UTC(y, m - 1, d);
  };
  const startT = parse(start);
  const endT = parse(end);
  const year = new Date(startT).getUTCFullYear();

  const mx = 32;
  const my = 16;
  const gap = 2;
  const monthGapX = 12;
  const monthGapY = 8;
  const monthCols = 4;
  const monthRows = 3;
  const days = 7;
  const weeks = 5;

  const cellW =
    (width - 2 * mx - monthGapX * (monthCols - 1) -
      gap * (days - 1) * monthCols) / (days * monthCols);
  const cellH =
    (height - 2 * my - monthGapY * (monthRows - 1) -
      gap * (weeks - 1) * monthRows) / (weeks * monthRows);
  const monthW = days * cellW + (days - 1) * gap;
  const monthH = weeks * cellH + (weeks - 1) * gap;

  const cells = [];
  const outlines = [];
  for (let month = 0; month < 12; month++) {
    const mx0 = mx + (month % monthCols) * (monthW + monthGapX);
    const my0 = my + Math.floor(month / monthCols) * (monthH + monthGapY);
    const lead = (new Date(Date.UTC(year, month, 1)).getUTCDay() + 6) % 7; // Monday = 0
    const numDays = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    const slots = Array(days * weeks).fill(null);
    for (let d = 1; d <= numDays; d++) {
      slots[(lead + d - 1) % (days * weeks)] = Date.UTC(year, month, d);
    }
    slots.forEach((t, i) => {
      if (t === null) return;
      cells.push({
        x: mx0 + (i % days) * (cellW + gap),
        y: my0 + Math.floor(i / days) * (cellH + gap),
        t,
      });
    });
    outlines.push(
      outlinePath(
        slots.map((t) => t !== null),
        days,
        (c) => mx0 + c * (cellW + gap) - gap / 2,
        (r) => my0 + r * (cellH + gap) - gap / 2,
      ),
    );
  }

  const inRange = (d) => d.t >= startT && d.t <= endT;

  d3.select(svg)
    .selectAll("rect.cell")
    .data(cells)
    .join("rect")
    .attr("class", (d) => (inRange(d) ? "cell highlight" : "cell"))
    .attr("x", (d) => d.x)
    .attr("y", (d) => d.y)
    .attr("width", cellW)
    .attr("height", cellH)
    .attr("rx", 1)
    .attr("fill", (d) =>
      inRange(d)
        ? "var(--ctp-mauve)"
        : d.t < startT
        ? "var(--ctp-overlay0)"
        : "var(--ctp-surface1)"
    );

  d3.select(svg)
    .selectAll("path.month")
    .data(outlines)
    .join("path")
    .attr("class", "month")
    .attr("d", (d) => d)
    .attr("fill", "none")
    .attr("stroke", "var(--ctp-overlay1)")
    .attr("stroke-width", 1);
}

/**
 * Rounded outline (SVG path) around the filled cells of a grid. `filled` is
 * row-major with `cols` columns; `px`/`py` map grid-line indices to pixels.
 * The outline is pushed `offset` px outward and its corners rounded.
 */
function outlinePath(filled, cols, px, py, offset = 2, radius = 4) {
  const rows = filled.length / cols;
  const isFilled = (c, r) =>
    c >= 0 && c < cols && r >= 0 && r < rows && filled[r * cols + c];

  // Clockwise boundary edges between filled and empty cells, keyed by start.
  const edges = new Map();
  const add = (c0, r0, c1, r1) => edges.set(`${c0},${r0}`, [c0, r0, c1, r1]);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!isFilled(c, r)) continue;
      if (!isFilled(c, r - 1)) add(c, r, c + 1, r);
      if (!isFilled(c + 1, r)) add(c + 1, r, c + 1, r + 1);
      if (!isFilled(c, r + 1)) add(c + 1, r + 1, c, r + 1);
      if (!isFilled(c - 1, r)) add(c, r + 1, c, r);
    }
  }

  let d = "";
  while (edges.size) {
    // Walk one loop of edges, then keep only the corners.
    const loopEdges = [];
    let e = edges.values().next().value;
    while (e) {
      edges.delete(`${e[0]},${e[1]}`);
      loopEdges.push(e);
      e = edges.get(`${e[2]},${e[3]}`);
    }
    const dirOf = (e) => [Math.sign(e[2] - e[0]), Math.sign(e[3] - e[1])];
    const loop = [];
    loopEdges.forEach((e, i) => {
      const dir = dirOf(e);
      const nextDir = dirOf(loopEdges[(i + 1) % loopEdges.length]);
      if (dir[0] === nextDir[0] && dir[1] === nextDir[1]) return;
      // Outward normal of a clockwise edge (y down) is (dy, -dx).
      loop.push({
        x: px(e[2]) + offset * (dir[1] + nextDir[1]),
        y: py(e[3]) - offset * (dir[0] + nextDir[0]),
        dir,
        nextDir,
      });
    });

    const n = loop.length;
    const len = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
    const pts = loop.map((p, i) => {
      const prev = loop[(i - 1 + n) % n];
      const next = loop[(i + 1) % n];
      const rad = Math.min(radius, len(prev, p) / 2, len(p, next) / 2);
      return {
        p,
        a: [p.x - rad * p.dir[0], p.y - rad * p.dir[1]],
        b: [p.x + rad * p.nextDir[0], p.y + rad * p.nextDir[1]],
      };
    });
    d += `M${pts[0].a}`;
    for (let i = 0; i < n; i++) {
      d += `Q${pts[i].p.x},${pts[i].p.y} ${pts[i].b}L${pts[(i + 1) % n].a}`;
    }
    d += "Z";
  }
  return d;
}

calendarHero(document.querySelector("#hero"), {
  start: "2026-09-28",
  end: "2026-10-04",
});
