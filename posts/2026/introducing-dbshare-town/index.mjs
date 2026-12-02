import * as d3 from "npm:d3-selection";

// Catppuccin accent colors, defined as --hero-c1..13 in index.md.
const COLORS = Array.from({ length: 13 }, (_, i) => `var(--hero-c${i + 1})`);
const NUM_RECTS = 12;
// How much a rect grows at the peak of each breath.
const BREATH_SCALE = 1.08;

const rand = (min, max) => min + Math.random() * (max - min);

/**
 * 12 rectangles of random size, position and Catppuccin color that slowly
 * "breathe": scaling up and back down around their centers over a few
 * seconds, each on its own rhythm. They're placed so even at full breath
 * none overflow the container. Redraws whenever the parent's width changes.
 */
export function hero(svg) {
  let lastWidth = null;
  new ResizeObserver(() => {
    const width = svg.parentElement.clientWidth;
    if (width === lastWidth) return;
    lastWidth = width;
    d3.select(svg).selectAll("*").remove();
    draw(svg, width);
  }).observe(svg.parentElement);
}

function draw(svg, width) {
  const height = (width * 9) / 16 / 2;
  svg.setAttribute("width", width);
  svg.setAttribute("height", height);

  d3.select(svg).append("style").text(`
    @keyframes hero-breathe {
      0%, 100% { transform: scale(1); }
      50% { transform: scale(${BREATH_SCALE}); }
    }
    .box {
      transform-box: fill-box;
      transform-origin: center;
      animation: hero-breathe var(--breath) ease-in-out infinite;
      animation-delay: var(--delay);
    }
    @media (prefers-reduced-motion: reduce) {
      .box { animation: none; }
    }
  `);

  d3.select(svg)
    .append("rect")
    .attr("width", width)
    .attr("height", height)
    .attr("fill", "var(--svg-bg)");

  const data = Array.from({ length: NUM_RECTS }, () => {
    const w = rand(0.06, 0.25) * width;
    const h = rand(0.12, 0.5) * height;
    // Room each side needs so the rect still fits at full breath.
    const padX = (w * (BREATH_SCALE - 1)) / 2;
    const padY = (h * (BREATH_SCALE - 1)) / 2;
    const breath = rand(3, 6);
    return {
      w,
      h,
      x: rand(padX, width - w - padX),
      y: rand(padY, height - h - padY),
      breath,
      // Negative delay starts each rect partway through its cycle.
      delay: -rand(0, breath),
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
    };
  });

  d3.select(svg)
    .selectAll("rect.box")
    .data(data)
    .join("rect")
    .attr("class", "box")
    .attr("x", (d) => d.x)
    .attr("y", (d) => d.y)
    .attr("width", (d) => d.w)
    .attr("height", (d) => d.h)
    .attr("fill", (d) => d.color)
    .attr("fill-opacity", 0.6)
    .attr("rx", 2)
    .style("--breath", (d) => `${d.breath}s`)
    .style("--delay", (d) => `${d.delay}s`);
}

hero(document.querySelector("#hero"));
