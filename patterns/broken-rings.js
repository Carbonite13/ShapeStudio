import { createPRNG } from "../core/prng.js";
import { f, mergeByBucket, wrapSVG } from "../core/svg-helpers.js";

export default {
  name: "Concentric Broken Rings",
  params: [
    { id: "rings", type: "range", label: "Ring Count", min: 4, max: 36, step: 1, default: 16 },
    { id: "segments", type: "range", label: "Segments / Ring", min: 2, max: 12, step: 1, default: 5 },
    { id: "gapRatio", type: "range", label: "Gap Ratio", min: 0.1, max: 0.85, step: 0.05, default: 0.35 },
    { id: "strokeWidth", type: "range", label: "Stroke Width", min: 1, max: 18, step: 0.5, default: 4.5 },
    {
      id: "taperMode",
      type: "select",
      label: "Radial Weight",
      options: [
        { label: "Uniform", value: "uniform" },
        { label: "Thin Center", value: "inner" },
        { label: "Thin Edge", value: "outer" },
      ],
      default: "outer",
    },
    { id: "capRound", type: "checkbox", label: "Rounded Caps", default: true },
    { id: "seed", type: "range", label: "Random Seed", min: 1, max: 999, step: 1, default: 42 },
  ],
  generate({
    width = 600,
    height = 600,
    rings = 16,
    segments = 5,
    gapRatio = 0.35,
    strokeWidth = 4.5,
    taperMode = "outer",
    capRound = true,
    seed = 42,
    bgColor = "#111111",
    bgAlpha = 1,
    strokeColor = "#f4f4f0",
  }) {
    const rand = createPRNG(seed);
    const cx = width / 2;
    const cy = height / 2;
    const minR = 24;
    const maxR = Math.min(cx, cy) - 36;
    const stepR = rings > 1 ? (maxR - minR) / (rings - 1) : 0;

    const entries = [];

    for (let i = 0; i < rings; i++) {
      const t = rings > 1 ? i / (rings - 1) : 0;
      const r = minR + i * stepR;

      let scale = 1;
      if (taperMode === "outer") scale = 1 - t * 0.65;
      else if (taperMode === "inner") scale = 0.35 + t * 0.65;
      const sw = f(Math.max(0.5, strokeWidth * scale));

      const baseAngle = rand() * Math.PI * 2;
      const slice = (Math.PI * 2) / segments;
      const arcSpan = slice * (1 - gapRatio);

      if (arcSpan <= 0.01) continue;

      const largeArc = arcSpan > Math.PI ? 1 : 0;
      const rf = f(r);

      for (let s = 0; s < segments; s++) {
        const jitter = (rand() - 0.5) * slice * gapRatio * 0.6;
        const a1 = baseAngle + s * slice + jitter;
        const a2 = a1 + arcSpan;

        const x1 = cx + r * Math.cos(a1);
        const y1 = cy + r * Math.sin(a1);
        const x2 = cx + r * Math.cos(a2);
        const y2 = cy + r * Math.sin(a2);

        const d = `M${f(x1)} ${f(y1)} A${rf} ${rf} 0 ${largeArc} 1 ${f(x2)} ${f(y2)}`;
        entries.push({ key: sw, d });
      }
    }

    const mergedRings = mergeByBucket(
      entries,
      (sw, d) => `<path d="${d}" stroke-width="${sw}"/>`
    );

    const linecap = capRound ? "round" : "butt";
    const body = `<g id="broken-rings" fill="none" stroke="${strokeColor}" stroke-linecap="${linecap}">\n    ${mergedRings}\n  </g>`;

    return wrapSVG({ width, height, bgColor, bgAlpha, body });
  },
};
