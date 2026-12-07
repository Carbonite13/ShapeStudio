import { createPRNG } from "../core/prng.js";
import { f, mergeByBucket, wrapSVG } from "../core/svg-helpers.js";

export default {
    name: "Truchet Weave",
    params: [
        { id: "gridSize", type: "range", label: "Grid Cells", min: 4, max: 24, step: 2, default: 10 },
        { id: "strands", type: "range", label: "Parallel Strands", min: 1, max: 3, step: 1, default: 2 },
        { id: "strokeWidth", type: "range", label: "Line Weight", min: 1, max: 8, step: 0.5, default: 2.5 },
        {
            id: "symmetry",
            type: "select",
            label: "Symmetry Mode",
            options: [
                { label: "Free Weave", value: "none" },
                { label: "4-Way Mirror", value: "quad" },
            ],
            default: "quad",
        },
        { id: "showNodes", type: "checkbox", label: "Corner Pins", default: true },
        { id: "seed", type: "range", label: "Random Seed", min: 1, max: 999, step: 1, default: 42 },
    ],
    generate({
        width = 600,
        height = 600,
        gridSize = 10,
        strands = 2,
        strokeWidth = 2.5,
        symmetry = "quad",
        showNodes = true,
        seed = 42,
        bgColor = "#111111",
        bgAlpha = 1,
        strokeColor = "#f4f4f0",
    }) {
        const rand = createPRNG(seed);
        const pad = 32;
        const innerW = width - pad * 2;
        const innerH = height - pad * 2;
        const cellW = innerW / gridSize;
        const cellH = innerH / gridSize;

        // Pre-generate tile orientations with optional 4-way mirror symmetry
        const half = Math.ceil(gridSize / 2);
        const baseGrid = Array.from({ length: gridSize }, () =>
            Array.from({ length: gridSize }, () => (rand() > 0.5 ? 1 : 0))
        );

        const getOrientation = (r, c) => {
            if (symmetry === "none") return baseGrid[r][c];
            const mr = r < half ? r : gridSize - 1 - r;
            const mc = c < half ? c : gridSize - 1 - c;
            const flipped = (r >= half ? 1 : 0) ^ (c >= half ? 1 : 0);
            return baseGrid[mr][mc] ^ flipped;
        };

        const entries = [];
        const pinNodes = [];

        for (let r = 0; r < gridSize; r++) {
            for (let c = 0; c < gridSize; c++) {
                const x = pad + c * cellW;
                const y = pad + r * cellH;
                const orient = getOrientation(r, c);

                for (let s = 0; s < strands; s++) {
                    const offsetRatio = strands === 1 ? 0.5 : 0.32 + (s / (strands - 1)) * 0.36;
                    const rx = cellW * offsetRatio;
                    const ry = cellH * offsetRatio;
                    const opacity = strands === 1 ? 1 : s % 2 === 0 ? 1 : 0.45;

                    let d;
                    if (orient === 0) {
                        // Top-left and bottom-right quarter arcs
                        d =
                            `M${f(x + rx)} ${f(y)} A${f(rx)} ${f(ry)} 0 0 1 ${f(x)} ${f(y + ry)} ` +
                            `M${f(x + cellW - rx)} ${f(y + cellH)} A${f(rx)} ${f(ry)} 0 0 1 ${f(x + cellW)} ${f(y + cellH - ry)}`;
                    } else {
                        // Top-right and bottom-left quarter arcs
                        d =
                            `M${f(x + cellW - rx)} ${f(y)} A${f(rx)} ${f(ry)} 0 0 0 ${f(x + cellW)} ${f(y + ry)} ` +
                            `M${f(x + rx)} ${f(y + cellH)} A${f(rx)} ${f(ry)} 0 0 0 ${f(x)} ${f(y + cellH - ry)}`;
                    }
                    entries.push({ key: opacity, d });
                }

                if (showNodes && r > 0 && c > 0) {
                    pinNodes.push({ x, y });
                }
            }
        }

        const merged = mergeByBucket(
            entries,
            (opacity, d) => `<path d="${d}" stroke-opacity="${opacity}"/>`
        );

        const parts = [
            `<g id="truchet-arcs" fill="none" stroke="${strokeColor}" stroke-width="${f(strokeWidth)}" stroke-linecap="round">\n    ${merged}\n  </g>`,
        ];

        if (showNodes && pinNodes.length > 0) {
            const dots = pinNodes
                .map((p) => `<circle cx="${f(p.x)}" cy="${f(p.y)}" r="${f(Math.max(1.5, strokeWidth * 0.7))}"/>`)
                .join("\n    ");
            parts.push(`<g id="truchet-pins" fill="${strokeColor}" fill-opacity="0.5">\n    ${dots}\n  </g>`);
        }

        return wrapSVG({ width, height, bgColor, bgAlpha, body: parts.join("\n  ") });
    },
};