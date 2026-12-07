import { createPRNG } from "../core/prng.js";
import { f, mergeByBucket, wrapSVG } from "../core/svg-helpers.js";

export default {
    name: "Recursive Grid",
    params: [
        { id: "maxDepth", type: "range", label: "Subdivision Depth", min: 2, max: 7, step: 1, default: 5 },
        { id: "splitProb", type: "range", label: "Split Density", min: 0.4, max: 0.98, step: 0.02, default: 0.82 },
        { id: "padding", type: "range", label: "Cell Padding", min: 0, max: 10, step: 1, default: 3 },
        { id: "hatchDensity", type: "range", label: "Hatch Frequency", min: 0, max: 0.6, step: 0.05, default: 0.25 },
        { id: "strokeWidth", type: "range", label: "Line Weight", min: 0.75, max: 4, step: 0.25, default: 1.5 },
        { id: "seed", type: "range", label: "Random Seed", min: 1, max: 999, step: 1, default: 42 },
    ],
    generate({
        width = 600,
        height = 600,
        maxDepth = 5,
        splitProb = 0.82,
        padding = 3,
        hatchDensity = 0.25,
        strokeWidth = 1.5,
        seed = 42,
        bgColor = "#111111",
        bgAlpha = 1,
        strokeColor = "#f4f4f0",
    }) {
        const rand = createPRNG(seed);
        const outerPad = 32;
        const boxEntries = [];
        const hatchEntries = [];

        const subdivide = (x, y, w, h, depth) => {
            const canSplit = depth < maxDepth && w > 28 && h > 28;
            if (canSplit && (depth < 2 || rand() < splitProb)) {
                const splitHoriz = w === h ? rand() > 0.5 : w > h;
                const ratio = 0.3 + rand() * 0.4; // Asymmetric architectural split
                if (splitHoriz) {
                    const w1 = w * ratio;
                    subdivide(x, y, w1, h, depth + 1);
                    subdivide(x + w1, y, w - w1, h, depth + 1);
                } else {
                    const h1 = h * ratio;
                    subdivide(x, y, w, h1, depth + 1);
                    subdivide(x, y + h1, w, h - h1, depth + 1);
                }
                return;
            }

            const bx = x + padding;
            const by = y + padding;
            const bw = w - padding * 2;
            const bh = h - padding * 2;
            if (bw <= 2 || bh <= 2) return;

            const opacity = Math.min(1, Math.max(0.3, Math.round((0.4 + (depth / maxDepth) * 0.6) * 5) / 5));
            boxEntries.push({
                key: opacity,
                d: `M${f(bx)} ${f(by)} H${f(bx + bw)} V${f(by + bh)} H${f(bx)} Z`,
            });

            // Optional internal diagonal/parallel hatch lines on leaf cells
            if (rand() < hatchDensity) {
                const step = 6;
                const horiz = bw > bh;
                const lines = [];
                if (horiz) {
                    for (let lx = bx + step; lx < bx + bw; lx += step) {
                        lines.push(`M${f(lx)} ${f(by)} V${f(by + bh)}`);
                    }
                } else {
                    for (let ly = by + step; ly < by + bh; ly += step) {
                        lines.push(`M${f(bx)} ${f(ly)} H${f(bx + bw)}`);
                    }
                }
                if (lines.length > 0) {
                    hatchEntries.push({ key: 0.35, d: lines.join(" ") });
                }
            }
        };

        subdivide(outerPad, outerPad, width - outerPad * 2, height - outerPad * 2, 0);

        const mergedBoxes = mergeByBucket(
            boxEntries,
            (opacity, d) => `<path d="${d}" stroke-opacity="${opacity}"/>`
        );
        const mergedHatches = mergeByBucket(
            hatchEntries,
            (opacity, d) => `<path d="${d}" stroke-opacity="${opacity}"/>`
        );

        const parts = [
            `<g id="grid-frames" fill="none" stroke="${strokeColor}" stroke-width="${f(strokeWidth)}">\n    ${mergedBoxes}\n  </g>`,
        ];
        if (mergedHatches) {
            parts.push(
                `<g id="grid-hatches" fill="none" stroke="${strokeColor}" stroke-width="${f(strokeWidth * 0.6)}">\n    ${mergedHatches}\n  </g>`
            );
        }

        return wrapSVG({ width, height, bgColor, bgAlpha, body: parts.join("\n  ") });
    },
};