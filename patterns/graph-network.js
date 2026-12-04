import { createPRNG } from "../core/prng.js";
import { f, mergeByBucket, wrapSVG } from "../core/svg-helpers.js";

export default {
  name: "Graph Network",
  params: [
    { id: "nodeCount", type: "range", label: "Node Count", min: 10, max: 120, step: 2, default: 45 },
    { id: "spread", type: "range", label: "Distribution Spread", min: 0, max: 1, step: 0.05, default: 0.8 },
    { id: "maxDist", type: "range", label: "Link Distance", min: 40, max: 250, step: 5, default: 130 },
    { id: "nodeRadius", type: "range", label: "Node Radius", min: 1, max: 12, step: 0.5, default: 4 },
    { id: "strokeWidth", type: "range", label: "Line Weight", min: 0.5, max: 6, step: 0.25, default: 1.5 },
    {
      id: "lineStyle",
      type: "select",
      label: "Edge Style",
      options: [
        { label: "Straight", value: "straight" },
        { label: "Curved", value: "curved" },
      ],
      default: "straight",
    },
    { id: "showNodes", type: "checkbox", label: "Show Nodes", default: true },
    { id: "seed", type: "range", label: "Random Seed", min: 1, max: 999, step: 1, default: 42 },
  ],
  generate({
    width = 600,
    height = 600,
    nodeCount = 45,
    spread = 0.8,
    maxDist = 130,
    nodeRadius = 4,
    strokeWidth = 1.5,
    lineStyle = "straight",
    showNodes = true,
    seed = 42,
    bgColor = "#111111",
    bgAlpha = 1,
    strokeColor = "#f4f4f0",
  }) {
    const rand = createPRNG(seed);
    const pad = 40;
    const innerW = width - pad * 2;
    const innerH = height - pad * 2;

    // 1. Build stratified grid cells for even spatial coverage
    const cols = Math.ceil(Math.sqrt(nodeCount * (innerW / innerH)));
    const rows = Math.ceil(nodeCount / cols);
    const cellW = innerW / cols;
    const cellH = innerH / rows;

    const cells = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        cells.push({ c, r });
      }
    }

    // 2. Deterministically shuffle grid cells (Fisher-Yates)
    for (let i = cells.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [cells[i], cells[j]] = [cells[j], cells[i]];
    }

    // 3. Blend between pure random scatter (spread = 0) and jittered cell center (spread = 1)
    const nodes = Array.from({ length: nodeCount }, (_, idx) => {
      const cell = cells[idx % cells.length];
      // Jittered position within assigned cell (keeps 20% margin inside cell so neighbors don't touch)
      const jitter = 0.8;
      const cellX = pad + (cell.c + 0.5 + (rand() - 0.5) * jitter) * cellW;
      const cellY = pad + (cell.r + 0.5 + (rand() - 0.5) * jitter) * cellH;

      // Pure uniform random fallback
      const randX = pad + rand() * innerW;
      const randY = pad + rand() * innerH;

      return {
        x: randX + (cellX - randX) * spread,
        y: randY + (cellY - randY) * spread,
      };
    });

    // 4. Connect nearby nodes and bucket by quantized opacity
    const edgeEntries = [];
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i];
        const b = nodes[j];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);

        if (dist <= maxDist) {
          const rawOpacity = Math.max(0.1, 1 - dist / maxDist);
          const bucket = Math.min(1, Math.max(0.2, Math.round(rawOpacity * 5) / 5));

          let d;
          if (lineStyle === "curved") {
            const mx = (a.x + b.x) / 2 - (b.y - a.y) * 0.15;
            const my = (a.y + b.y) / 2 + (b.x - a.x) * 0.15;
            d = `M${f(a.x)} ${f(a.y)} Q${f(mx)} ${f(my)} ${f(b.x)} ${f(b.y)}`;
          } else {
            d = `M${f(a.x)} ${f(a.y)} L${f(b.x)} ${f(b.y)}`;
          }

          edgeEntries.push({ key: bucket, d });
        }
      }
    }

    const mergedEdges = mergeByBucket(
      edgeEntries,
      (opacity, d) => `<path d="${d}" stroke-opacity="${opacity}"/>`
    );

    const parts = [
      `<g id="edges" fill="none" stroke="${strokeColor}" stroke-width="${f(strokeWidth)}" stroke-linecap="round">\n    ${mergedEdges}\n  </g>`,
    ];

    if (showNodes) {
      const circles = nodes
        .map((n) => `<circle cx="${f(n.x)}" cy="${f(n.y)}" r="${f(nodeRadius)}"/>`)
        .join("\n    ");
      parts.push(`<g id="nodes" fill="${strokeColor}">\n    ${circles}\n  </g>`);
    }

    return wrapSVG({ width, height, bgColor, bgAlpha, body: parts.join("\n  ") });
  },
};
