import { createPRNG } from "../core/prng.js";
import { f, mergeByBucket, wrapSVG } from "../core/svg-helpers.js";

// Seeded 2D smooth value noise with fractional Brownian motion (fBm)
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
    name: "Topography Contours",
    params: [
        { id: "levels", type: "range", label: "Contour Levels", min: 4, max: 32, step: 1, default: 14 },
        { id: "scale", type: "range", label: "Terrain Zoom", min: 1.5, max: 7, step: 0.25, default: 3.2 },
        { id: "octaves", type: "range", label: "Ridge Detail", min: 1, max: 4, step: 1, default: 3 },
        { id: "resolution", type: "range", label: "Grid Precision", min: 30, max: 90, step: 5, default: 60 },
        { id: "strokeWidth", type: "range", label: "Line Weight", min: 0.5, max: 4, step: 0.25, default: 1.25 },
        {
            id: "indexLines",
            type: "select",
            label: "Index Contours",
            options: [
                { label: "Uniform Weight", value: "none" },
                { label: "Every 4th Bold", value: "every4" },
                { label: "Elevation Fade", value: "fade" },
            ],
            default: "every4",
        },
        { id: "seed", type: "range", label: "Random Seed", min: 1, max: 999, step: 1, default: 42 },
    ],
    generate({
        width = 600,
        height = 600,
        levels = 14,
        scale = 3.2,
        octaves = 3,
        resolution = 60,
        strokeWidth = 1.25,
        indexLines = "every4",
        seed = 42,
        bgColor = "#111111",
        bgAlpha = 1,
        strokeColor = "#f4f4f0",
    }) {
        const fbm = createNoise2D(seed);
        const pad = 28;
        const innerW = width - pad * 2;
        const innerH = height - pad * 2;

        const cols = resolution;
        const rows = resolution;
        const cellW = innerW / cols;
        const cellH = innerH / rows;

        // 1. Sample 2D heightmap
        const grid = Array.from({ length: rows + 1 }, (_, y) =>
            Array.from({ length: cols + 1 }, (_, x) =>
                fbm((x / cols) * scale, (y / rows) * scale, octaves)
            )
        );

        const entries = [];
        const interp = (v1, v2, t) => (Math.abs(v2 - v1) < 1e-6 ? 0.5 : (t - v1) / (v2 - v1));

        // 2. Trace isolines via Marching Squares for each elevation threshold
        for (let l = 1; l < levels; l++) {
            const threshold = 0.15 + (l / levels) * 0.7;
            const isIndex = indexLines === "every4" && l % 4 === 0;

            let bucketKey = f(strokeWidth);
            if (indexLines === "every4") {
                bucketKey = isIndex ? `${f(strokeWidth * 2)}|1` : `${f(strokeWidth * 0.85)}|0.65`;
            } else if (indexLines === "fade") {
                const alpha = (0.25 + (l / levels) * 0.75).toFixed(2);
                bucketKey = `${f(strokeWidth)}|${alpha}`;
            } else {
                bucketKey = `${f(strokeWidth)}|1`;
            }

            for (let y = 0; y < rows; y++) {
                for (let x = 0; x < cols; x++) {
                    const tl = grid[y][x];
                    const tr = grid[y][x + 1];
                    const br = grid[y + 1][x + 1];
                    const bl = grid[y + 1][x];

                    const state =
                        (tl >= threshold ? 8 : 0) |
                        (tr >= threshold ? 4 : 0) |
                        (br >= threshold ? 2 : 0) |
                        (bl >= threshold ? 1 : 0);

                    if (state === 0 || state === 15) continue;

                    const x0 = pad + x * cellW;
                    const y0 = pad + y * cellH;

                    const top = [x0 + interp(tl, tr, threshold) * cellW, y0];
                    const right = [x0 + cellW, y0 + interp(tr, br, threshold) * cellH];
                    const bottom = [x0 + interp(bl, br, threshold) * cellW, y0 + cellH];
                    const left = [x0, y0 + interp(tl, bl, threshold) * cellH];

                    const segs = [];
                    switch (state) {
                        case 1:
                        case 14:
                            segs.push([left, bottom]);
                            break;
                        case 2:
                        case 13:
                            segs.push([bottom, right]);
                            break;
                        case 3:
                        case 12:
                            segs.push([left, right]);
                            break;
                        case 4:
                        case 11:
                            segs.push([top, right]);
                            break;
                        case 5:
                            segs.push([left, top], [bottom, right]);
                            break;
                        case 6:
                        case 9:
                            segs.push([top, bottom]);
                            break;
                        case 7:
                        case 8:
                            segs.push([left, top]);
                            break;
                        case 10:
                            segs.push([top, right], [left, bottom]);
                            break;
                    }

                    for (const [p1, p2] of segs) {
                        entries.push({
                            key: bucketKey,
                            d: `M${f(p1[0])} ${f(p1[1])} L${f(p2[0])} ${f(p2[1])}`,
                        });
                    }
                }
            }
        }

        // 3. Merge segments by weight/opacity bucket into clean compound <path> tags
        const mergedContours = mergeByBucket(entries, (key, d) => {
            const [sw, op] = key.split("|");
            const opAttr = op && op !== "1" ? ` stroke-opacity="${op}"` : "";
            return `<path d="${d}" stroke-width="${sw}"${opAttr}/>`;
        });

        const body = `<g id="topography" fill="none" stroke="${strokeColor}" stroke-linecap="round" stroke-linejoin="round">\n    ${mergedContours}\n  </g>`;
        return wrapSVG({ width, height, bgColor, bgAlpha, body });
    },
};
