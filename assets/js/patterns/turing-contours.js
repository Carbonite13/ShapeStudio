import { createPRNG } from "../core/prng.js";
import { f, mergeByBucket, wrapSVG } from "../core/svg-helpers.js";

export default {
    name: "Turing Contours",
    params: [
        { id: "scale", type: "range", label: "Pattern Scale", min: 14, max: 60, step: 2, default: 28 },
        { id: "warp", type: "range", label: "Organic Warp", min: 0, max: 3, step: 0.15, default: 1.4 },
        { id: "levels", type: "range", label: "Contour Rings", min: 1, max: 6, step: 1, default: 3 },
        { id: "strokeWidth", type: "range", label: "Line Weight", min: 0.75, max: 4.5, step: 0.25, default: 1.5 },
        { id: "seed", type: "range", label: "Random Seed", min: 1, max: 999, step: 1, default: 42 },
    ],
    generate({
        width = 600,
        height = 600,
        scale = 28,
        warp = 1.4,
        levels = 3,
        strokeWidth = 1.5,
        seed = 42,
        bgColor = "#111111",
        bgAlpha = 1,
        strokeColor = "#f4f4f0",
    }) {
        const rand = createPRNG(seed);
        const pad = 32;
        const cols = 64;
        const rows = 64;
        const cellW = (width - pad * 2) / (cols - 1);
        const cellH = (height - pad * 2) / (rows - 1);

        // Multi-wave interference + domain warping to generate Turing-like ridges
        const phases = Array.from({ length: 6 }, () => rand() * Math.PI * 2);
        const grid = Array.from({ length: rows }, (_, r) =>
            Array.from({ length: cols }, (_, c) => {
                const x = (c * cellW) / scale;
                const y = (r * cellH) / scale;
                const wx = x + warp * Math.sin(y * 0.8 + phases[0]) * Math.cos(x * 0.6 + phases[1]);
                const wy = y + warp * Math.cos(x * 0.8 + phases[2]) * Math.sin(y * 0.6 + phases[3]);
                return (
                    Math.sin(wx * 2.2 + phases[4]) +
                    Math.sin(wy * 2.2 + phases[5]) +
                    Math.cos((wx + wy) * 1.5 + phases[0])
                );
            })
        );

        const entries = [];
        // Marching squares across iso-thresholds
        for (let l = 0; l < levels; l++) {
            const iso = -0.8 + (l / Math.max(1, levels - 1)) * 1.6;
            const opacity = Math.min(1, Math.max(0.25, Math.round((1 - (l / levels) * 0.65) * 5) / 5));

            for (let r = 0; r < rows - 1; r++) {
                for (let c = 0; c < cols - 1; c++) {
                    const v0 = grid[r][c];
                    const v1 = grid[r][c + 1];
                    const v2 = grid[r + 1][c + 1];
                    const v3 = grid[r + 1][c];

                    const idx =
                        (v0 > iso ? 8 : 0) |
                        (v1 > iso ? 4 : 0) |
                        (v2 > iso ? 2 : 0) |
                        (v3 > iso ? 1 : 0);

                    if (idx === 0 || idx === 15) continue;

                    const x0 = pad + c * cellW;
                    const y0 = pad + r * cellH;
                    const interp = (a, b) => (iso - a) / (b - a + 1e-6);

                    const top = { x: x0 + interp(v0, v1) * cellW, y: y0 };
                    const right = { x: x0 + cellW, y: y0 + interp(v1, v2) * cellH };
                    const bottom = { x: x0 + interp(v3, v2) * cellW, y: y0 + cellH };
                    const left = { x: x0, y: y0 + interp(v0, v3) * cellH };

                    const segs = [];
                    if (idx === 1 || idx === 14) segs.push([left, bottom]);
                    else if (idx === 2 || idx === 13) segs.push([bottom, right]);
                    else if (idx === 3 || idx === 12) segs.push([left, right]);
                    else if (idx === 4 || idx === 11) segs.push([top, right]);
                    else if (idx === 5) segs.push([left, top], [bottom, right]);
                    else if (idx === 6 || idx === 9) segs.push([top, bottom]);
                    else if (idx === 7 || idx === 8) segs.push([left, top]);
                    else if (idx === 10) segs.push([top, right], [left, bottom]);

                    for (const [p1, p2] of segs) {
                        entries.push({
                            key: opacity,
                            d: `M${f(p1.x)} ${f(p1.y)} L${f(p2.x)} ${f(p2.y)}`,
                        });
                    }
                }
            }
        }

        const merged = mergeByBucket(
            entries,
            (opacity, d) => `<path d="${d}" stroke-opacity="${opacity}"/>`
        );

        const body = `<g id="turing-contours" fill="none" stroke="${strokeColor}" stroke-width="${f(strokeWidth)}" stroke-linecap="round">\n    ${merged}\n  </g>`;
        return wrapSVG({ width, height, bgColor, bgAlpha, body });
    },
};