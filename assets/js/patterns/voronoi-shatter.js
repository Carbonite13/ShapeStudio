import { createPRNG } from "../core/prng.js";
import { f, mergeByBucket, wrapSVG } from "../core/svg-helpers.js";

export default {
    name: "Voronoi Shatter",
    params: [
        { id: "cellCount", type: "range", label: "Cell Count", min: 12, max: 120, step: 2, default: 48 },
        { id: "relaxation", type: "range", label: "Cell Regularity", min: 0, max: 4, step: 1, default: 1 },
        { id: "inset", type: "range", label: "Cell Gap", min: 0, max: 0.45, step: 0.03, default: 0.12 },
        { id: "strokeWidth", type: "range", label: "Line Weight", min: 0.5, max: 5, step: 0.25, default: 1.5 },
        { id: "showSeeds", type: "checkbox", label: "Show Nuclei", default: false },
        { id: "seed", type: "range", label: "Random Seed", min: 1, max: 999, step: 1, default: 42 },
    ],
    generate({
        width = 600,
        height = 600,
        cellCount = 48,
        relaxation = 1,
        inset = 0.12,
        strokeWidth = 1.5,
        showSeeds = false,
        seed = 42,
        bgColor = "#111111",
        bgAlpha = 1,
        strokeColor = "#f4f4f0",
    }) {
        const rand = createPRNG(seed);
        const pad = 32;

        let sites = Array.from({ length: cellCount }, () => ({
            x: pad + rand() * (width - pad * 2),
            y: pad + rand() * (height - pad * 2),
        }));

        // Half-plane polygon clipping helper
        const clipPoly = (poly, px, py, nx, ny) => {
            const out = [];
            for (let i = 0; i < poly.length; i++) {
                const a = poly[i];
                const b = poly[(i + 1) % poly.length];
                const da = (a.x - px) * nx + (a.y - py) * ny;
                const db = (b.x - px) * nx + (b.y - py) * ny;
                if (da >= 0) out.push(a);
                if ((da >= 0 && db < 0) || (da < 0 && db >= 0)) {
                    const t = da / (da - db);
                    out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
                }
            }
            return out;
        };

        const computeCells = (pts) =>
            pts.map((site, idx) => {
                let poly = [
                    { x: pad, y: pad },
                    { x: width - pad, y: pad },
                    { x: width - pad, y: height - pad },
                    { x: pad, y: height - pad },
                ];
                for (let j = 0; j < pts.length; j++) {
                    if (idx === j) continue;
                    const other = pts[j];
                    const mx = (site.x + other.x) * 0.5;
                    const my = (site.y + other.y) * 0.5;
                    poly = clipPoly(poly, mx, my, site.x - other.x, site.y - other.y);
                    if (poly.length === 0) break;
                }
                return poly;
            });

        let cells = computeCells(sites);

        // Lloyd's relaxation for organic even spacing
        for (let r = 0; r < relaxation; r++) {
            sites = cells.map((poly, idx) => {
                if (poly.length < 3) return sites[idx];
                const cx = poly.reduce((s, p) => s + p.x, 0) / poly.length;
                const cy = poly.reduce((s, p) => s + p.y, 0) / poly.length;
                return { x: cx, y: cy };
            });
            cells = computeCells(sites);
        }

        const entries = [];
        const maxDist = Math.hypot(width * 0.5, height * 0.5);

        cells.forEach((poly, idx) => {
            if (poly.length < 3) return;
            const cx = poly.reduce((s, p) => s + p.x, 0) / poly.length;
            const cy = poly.reduce((s, p) => s + p.y, 0) / poly.length;
            const shrunk = poly.map((p) => ({
                x: cx + (p.x - cx) * (1 - inset),
                y: cy + (p.y - cy) * (1 - inset),
            }));

            const distNorm = Math.hypot(sites[idx].x - width * 0.5, sites[idx].y - height * 0.5) / maxDist;
            const opacity = Math.min(1, Math.max(0.2, Math.round((1 - distNorm * 0.7) * 5) / 5));

            const d =
                shrunk.map((p, i) => `${i === 0 ? "M" : "L"}${f(p.x)} ${f(p.y)}`).join(" ") + " Z";
            entries.push({ key: opacity, d });
        });

        const merged = mergeByBucket(
            entries,
            (opacity, d) => `<path d="${d}" stroke-opacity="${opacity}"/>`
        );

        const parts = [
            `<g id="voronoi-cells" fill="none" stroke="${strokeColor}" stroke-width="${f(strokeWidth)}" stroke-linejoin="round">\n    ${merged}\n  </g>`,
        ];

        if (showSeeds) {
            const dots = sites
                .map((s) => `<circle cx="${f(s.x)}" cy="${f(s.y)}" r="${f(Math.max(1.5, strokeWidth))}"/>`)
                .join("\n    ");
            parts.push(`<g id="voronoi-seeds" fill="${strokeColor}">\n    ${dots}\n  </g>`);
        }

        return wrapSVG({ width, height, bgColor, bgAlpha, body: parts.join("\n  ") });
    },
};