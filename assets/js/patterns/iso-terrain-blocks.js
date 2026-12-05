import { createPRNG } from "../core/prng.js";
import { f, wrapSVG } from "../core/svg-helpers.js";

// Seeded 2D smooth value noise with fBm
function createNoise2D(seed) {
    const rand = createPRNG(seed);
    const perm = new Uint8Array(512);
    const p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) p[i] = i;
    for (let i = 255; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [p[i], p[j]] = [p[j], p[i]];
    }
    for (let i = 0; i < 512; i++) perm[i] = p[i & 255];

    const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
    const lerp = (a, b, t) => a + t * (b - a);
    const hash = (x, y) => perm[(perm[x & 255] + (y & 255)) & 255] / 255;

    function noise(x, y) {
        const xi = Math.floor(x);
        const yi = Math.floor(y);
        const xf = fade(x - xi);
        const yf = fade(y - yi);

        const n00 = hash(xi, yi);
        const n10 = hash(xi + 1, yi);
        const n01 = hash(xi, yi + 1);
        const n11 = hash(xi + 1, yi + 1);

        return lerp(lerp(n00, n10, xf), lerp(n01, n11, xf), yf);
    }

    return function fbm(x, y, octaves = 3) {
        let val = 0;
        let amp = 0.5;
        let freq = 1;
        let norm = 0;
        for (let o = 0; o < octaves; o++) {
            val += noise(x * freq, y * freq) * amp;
            norm += amp;
            amp *= 0.5;
            freq *= 2.02;
        }
        return val / norm;
    };
}

export default {
    name: "Isometric Terrain Blocks",
    params: [
        { id: "gridSize", type: "range", label: "Grid Size", min: 6, max: 28, step: 1, default: 16 },
        { id: "heightScale", type: "range", label: "Elevation Scale", min: 20, max: 180, step: 5, default: 95 },
        { id: "noiseScale", type: "range", label: "Terrain Zoom", min: 1.2, max: 6, step: 0.2, default: 2.8 },
        { id: "gap", type: "range", label: "Block Spacing", min: 0, max: 0.4, step: 0.05, default: 0.1 },
        { id: "steps", type: "range", label: "Terrace Steps", min: 0, max: 16, step: 1, default: 0 },
        {
            id: "renderStyle",
            type: "select",
            label: "Block Shading",
            options: [
                { label: "Wireframe Occluded", value: "wireframe" },
                { label: "Shaded Faces", value: "shaded" },
                { label: "Top Lit Only", value: "toplit" },
            ],
            default: "wireframe",
        },
        { id: "strokeWidth", type: "range", label: "Line Weight", min: 0.5, max: 3, step: 0.25, default: 1.25 },
        { id: "seed", type: "range", label: "Random Seed", min: 1, max: 999, step: 1, default: 42 },
    ],
    generate({
        width = 600,
        height = 600,
        gridSize = 16,
        heightScale = 95,
        noiseScale = 2.8,
        gap = 0.1,
        steps = 0,
        renderStyle = "wireframe",
        strokeWidth = 1.25,
        seed = 42,
        bgColor = "#111111",
        bgAlpha = 1,
        strokeColor = "#f4f4f0",
    }) {
        const fbm = createNoise2D(seed);
        const cos30 = Math.cos(Math.PI / 6);
        const sin30 = 0.5;

        // Fit isometric diamond comfortably inside canvas with padding
        const usableWidth = width - 80;
        const cellSpan = usableWidth / (2 * gridSize * cos30);
        const blockSpan = cellSpan * (1 - gap);

        const hw = blockSpan * cos30;
        const hh = blockSpan * sin30;

        // Vertical anchor so tallest peaks and base sit balanced in viewport
        const originX = width / 2;
        const originY = height / 2 - (gridSize * cellSpan * sin30) / 2 + heightScale * 0.25;
        const baseDepth = 18;

        const blocks = [];

        // Painter's Algorithm: iterate back-to-front (gx + gy ascending) for proper 3D occlusion
        for (let gy = 0; gy < gridSize; gy++) {
            for (let gx = 0; gx < gridSize; gx++) {
                let n = fbm((gx / gridSize) * noiseScale, (gy / gridSize) * noiseScale, 3);

                // Optional stepped terracing for voxel-like plateaus
                if (steps > 1) {
                    n = Math.round(n * steps) / steps;
                }

                const elevation = n * heightScale;
                const extrudeH = elevation + baseDepth;

                // Project grid center to isometric 2D screen space
                const cx = originX + (gx - gy) * cellSpan * cos30;
                const cy = originY + (gx + gy) * cellSpan * sin30 - elevation;

                // Top face vertices (top, right, bottom, left)
                const tx = f(cx);
                const ty = f(cy - hh);
                const rx = f(cx + hw);
                const ry = f(cy);
                const bx = f(cx);
                const by = f(cy + hh);
                const lx = f(cx - hw);
                const ly = f(cy);

                // Extruded base vertices
                const rby = f(cy + extrudeH);
                const bby = f(cy + hh + extrudeH);
                const lby = f(cy + extrudeH);

                const topD = `M${tx} ${ty} L${rx} ${ry} L${bx} ${by} L${lx} ${ly} Z`;
                const leftD = `M${lx} ${ly} L${bx} ${by} L${bx} ${bby} L${lx} ${lby} Z`;
                const rightD = `M${bx} ${by} L${rx} ${ry} L${rx} ${rby} L${bx} ${bby} Z`;

                if (renderStyle === "shaded") {
                    blocks.push(
                        `<g>` +
                        `<path d="${leftD}" fill="${strokeColor}" fill-opacity="0.45"/>` +
                        `<path d="${rightD}" fill="${strokeColor}" fill-opacity="0.2"/>` +
                        `<path d="${topD}" fill="${strokeColor}" fill-opacity="0.9"/>` +
                        `</g>`
                    );
                } else if (renderStyle === "toplit") {
                    blocks.push(
                        `<g>` +
                        `<path d="${leftD}" fill="${bgColor}"/>` +
                        `<path d="${rightD}" fill="${bgColor}"/>` +
                        `<path d="${topD}" fill="${strokeColor}"/>` +
                        `</g>`
                    );
                } else {
                    // Wireframe occluded: fills with bgColor so front blocks cleanly hide back lines
                    blocks.push(`<path d="${leftD} ${rightD} ${topD}" fill="${bgColor}"/>`);
                }
            }
        }

        const groupStroke = renderStyle === "shaded" ? bgColor : strokeColor;
        const body = `<g id="iso-terrain-blocks" stroke="${groupStroke}" stroke-width="${f(strokeWidth)}" stroke-linejoin="round">\n    ${blocks.join("\n    ")}\n  </g>`;

        return wrapSVG({ width, height, bgColor, bgAlpha, body });
    },
};

