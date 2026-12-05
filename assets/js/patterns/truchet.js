import { createPRNG } from "../core/prng.js";
import { f, mergeByBucket, wrapSVG } from "../core/svg-helpers.js";

export default {
  name: "Truchet Quarter Arcs",
  params: [
    { id: "cols", type: "range", label: "Grid Size", min: 2, max: 32, step: 1, default: 10 },
    { id: "strokeWidth", type: "range", label: "Stroke Width", min: 1, max: 24, step: 0.5, default: 6 },
    { id: "taper", type: "range", label: "Radial Taper", min: -1, max: 1, step: 0.05, default: 0.65 },
    { id: "seed", type: "range", label: "Random Seed", min: 1, max: 999, step: 1, default: 42 },
  ],
  generate({
    width = 600,
    height = 600,
    cols = 10,
    strokeWidth = 6,
    taper = 0.65,
    seed = 42,
    bgColor = "#111111",
    bgAlpha = 1,
    strokeColor = "#f4f4f0",
  }) {
    const rand = createPRNG(seed);
    const rows = cols;
    const cellW = width / cols;
    const cellH = height / rows;
    const center = cols / 2;
    const maxDist = Math.hypot(center, center);
    const r = f(Math.min(cellW, cellH));

    const entries = [];

    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const cx = x * cellW;
        const cy = y * cellH;
        const dist = Math.hypot(x + 0.5 - center, y + 0.5 - center) / maxDist;
        const sw = f(Math.max(0.5, strokeWidth * (1 - dist * taper)));

        const paths = [
          `M${f(cx)} ${f(cy + cellH)} a${r} ${r} 0 0 1 ${r} -${r}`,
          `M${f(cx)} ${f(cy)} a${r} ${r} 0 0 1 ${r} ${r}`,
          `M${f(cx + cellW)} ${f(cy)} a${r} ${r} 0 0 1 -${r} ${r}`,
          `M${f(cx + cellW)} ${f(cy + cellH)} a${r} ${r} 0 0 1 -${r} -${r}`,
        ];

        entries.push({
          key: sw,
          d: paths[Math.floor(rand() * 4)],
        });
      }
    }

    const mergedArcs = mergeByBucket(
      entries,
      (sw, d) => `<path d="${d}" stroke-width="${sw}"/>`
    );

    const body = `<g id="truchet" fill="none" stroke="${strokeColor}" stroke-linecap="round">\n    ${mergedArcs}\n  </g>`;
    return wrapSVG({ width, height, bgColor, bgAlpha, body });
  },
};
