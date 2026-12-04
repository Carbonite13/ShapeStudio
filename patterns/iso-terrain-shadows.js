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

// Parse hex color to { r, g, b }
function parseHex(hex) {
    const clean = String(hex || "#000000").replace("#", "").trim();
    const full =
        clean.length === 3
            ? clean.split("").map((c) => c + c).join("")
            : clean.slice(0, 6).padEnd(6, "0");
    const n = parseInt(full, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

// Linearly interpolate between shadow base (bg) and lit highlight (fg)
function mixHex(rgbBg, rgbFg, t) {
    const clamp = Math.max(0, Math.min(1, t));
    const r = Math.round(rgbBg.r + (rgbFg.r - rgbBg.r) * clamp);
    const g = Math.round(rgbBg.g + (rgbFg.g - rgbBg.g) * clamp);
    const b = Math.round(rgbBg.b + (rgbFg.b - rgbBg.b) * clamp);
    return (
        "#" +
        [r, g, b]
            .map((v) => v.toString(16).padStart(2, "0"))
            .join("")
            .toUpperCase()
    );
}

export default {
    name: "Isometric Shadowed Blocks",
    params: [
        { id: "gridSize", type: "range", label: "Grid Size", min: 6, max: 30, step: 1, default: 18 },
        { id: "heightScale", type: "range", label: "Elevation Scale", min: 20, max: 180, step: 5, default: 105 },
        { id: "noiseScale", type: "range", label: "Terrain Zoom", min: 1.2, max: 6, step: 0.2, default: 2.8 },
        { id: "shadowDepth", type: "range", label: "Shadow Contrast", min: 0.2, max: 1, step: 0.05, default: 0.85 },
        { id: "ambientOcclusion", type: "range", label: "Valley AO", min: 0, max: 0.7, step: 0.05, default: 0.35 },
        { id: "gap", type: "range", label: "Block Spacing", min: 0, max: 0.35, step: 0.05, default: 0.05 },
        { id: "steps", type: "range", label: "Terrace Steps", min: 0, max: 16, step: 1, default: 0 },
        {
            id: "lightDir",
            type: "select",
            label: "Light Direction",
            options: [
                { label: "Left Lit", value: "left" },
                { label: "Right Lit", value: "right" },
                { label: "Top Overhead", value: "top" },
            ],
            default: "left",
        },
        { id: "castShadows", type: "checkbox", label: "Cast Neighbor Shadows", default: true },
        { id: "showOutlines", type: "checkbox", label: "Hairline Edges", default: false },
        { id: "seed", type: "range", label: "Random Seed", min: 1, max: 999, step: 1, default: 42 },
    ],
    generate({
        width = 600,
        height = 600,
        gridSize = 18,
        heightScale = 105,
        noiseScale = 2.8,
        shadowDepth = 0.85,
        ambientOcclusion = 0.35,
        gap = 0.05,
        steps = 0,
        lightDir = "left",
        castShadows = true,
        showOutlines = false,
        seed = 42,
        bgColor = "#111111",
        bgAlpha = 1,
        strokeColor = "#f4f4f0",
    }) {
        const fbm = createNoise2D(seed);
        const cos30 = Math.cos(Math.PI / 6);
        const sin30 = 0.5;

        const rgbBg = parseHex(bgColor);
        const rgbFg = parseHex(strokeColor);

        const usableWidth = width - 80;
        const cellSpan = usableWidth / (2 * gridSize * cos30);
        const blockSpan = cellSpan * (1 - gap);

        const hw = blockSpan * cos30;
        const hh = blockSpan * sin30;

        const originX = width / 2;
        const originY = height / 2 - (gridSize * cellSpan * sin30) / 2 + heightScale * 0.25;
        const baseDepth = 22;

        // 1. Precompute normalized heightmap so neighbors can cast shadows
        const heights = Array.from({ length: gridSize }, (_, gy) =>
            Array.from({ length: gridSize }, (_, gx) => {
                let n = fbm((gx / gridSize) * noiseScale, (gy / gridSize) * noiseScale, 3);
                if (steps > 1) n = Math.round(n * steps) / steps;
                return n;
            })
        );

        // 2. Directional face lighting weights
        let topLight = 1.0;
        let leftLight = 0.62;
        let rightLight = 0.28;

        if (lightDir === "right") {
            topLight = 1.0;
            leftLight = 0.28;
            rightLight = 0.62;
        } else if (lightDir === "top") {
            topLight = 1.0;
            leftLight = 0.42;
            rightLight = 0.36;
        }

        const blocks = [];

        // 3. Painter's Algorithm (back-to-front)
        for (let gy = 0; gy < gridSize; gy++) {
            for (let gx = 0; gx < gridSize; gx++) {
                const n = heights[gy][gx];
                const elevation = n * heightScale;
                const extrudeH = elevation + baseDepth;

                // Valley ambient occlusion darkens lower elevations
                const aoFactor = 1 - ambientOcclusion * (1 - n);

                // Neighbor cast shadow check along light vector
                let shadowFactor = 1;
                if (castShadows) {
                    const casterN =
                        lightDir === "right"
                            ? gy > 0
                                ? heights[gy - 1][gx]
                                : 0
                            : gx > 0
                                ? heights[gy][gx - 1]
                                : 0;

                    const heightDiff = casterN - n;
                    if (heightDiff > 0.02) {
                        shadowFactor = Math.max(0.45, 1 - heightDiff * 1.6);
                    }
                }

                // Compute final face brightness values
                const applyContrast = (w) => 1 - shadowDepth * (1 - w);
                const topFill = mixHex(rgbBg, rgbFg, applyContrast(topLight) * aoFactor * shadowFactor);
                const leftFill = mixHex(rgbBg, rgbFg, applyContrast(leftLight) * aoFactor);
                const rightFill = mixHex(rgbBg, rgbFg, applyContrast(rightLight) * aoFactor);

                const cx = originX + (gx - gy) * cellSpan * cos30;
                const cy = originY + (gx + gy) * cellSpan * sin30 - elevation;

                const tx = f(cx);
                const ty = f(cy - hh);
                const rx = f(cx + hw);
                const ry = f(cy);
                const bx = f(cx);
                const by = f(cy + hh);
                const lx = f(cx - hw);
                const ly = f(cy);

                const rby = f(cy + extrudeH);
                const bby = f(cy + hh + extrudeH);
                const lby = f(cy + extrudeH);

                const topD = `M${tx} ${ty} L${rx} ${ry} L${bx} ${by} L${lx} ${ly}Z`;
                const leftD = `M${lx} ${ly} L${bx} ${by} L${bx} ${bby} L${lx} ${lby}Z`;
                const rightD = `M${bx} ${by} L${rx} ${ry} L${rx} ${rby} L${bx} ${bby}Z`;

                blocks.push(
                    `<g>` +
                    `<path d="${leftD}" fill="${leftFill}"/>` +
                    `<path d="${rightD}" fill="${rightFill}"/>` +
                    `<path d="${topD}" fill="${topFill}"/>` +
                    `</g>`
                );
            }
        }

        const strokeAttrs = showOutlines
            ? `stroke="${mixHex(rgbBg, rgbFg, 0.25)}" stroke-width="0.6" stroke-linejoin="round"`
            : `stroke="none"`;

        const body = `<g id="iso-terrain-shadows" ${strokeAttrs}>\n    ${blocks.join("\n    ")}\n  </g>`;

        return wrapSVG({ width, height, bgColor, bgAlpha, body });
    },
};
