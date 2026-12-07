import { createPRNG } from "../core/prng.js";
import { f, mergeByBucket, wrapSVG } from "../core/svg-helpers.js";

export default {
    name: "Differential Growth",
    params: [
        { id: "iterations", type: "range", label: "Growth Iterations", min: 20, max: 180, step: 5, default: 95 },
        { id: "repulsionRadius", type: "range", label: "Fold Spacing", min: 10, max: 40, step: 1, default: 20 },
        { id: "maxEdgeLen", type: "range", label: "Split Threshold", min: 4, max: 16, step: 0.5, default: 7.5 },
        { id: "shells", type: "range", label: "Echo Shells", min: 1, max: 5, step: 1, default: 2 },
        { id: "strokeWidth", type: "range", label: "Line Weight", min: 0.75, max: 5, step: 0.25, default: 1.75 },
        { id: "seed", type: "range", label: "Random Seed", min: 1, max: 999, step: 1, default: 42 },
    ],
    generate({
        width = 600,
        height = 600,
        iterations = 95,
        repulsionRadius = 20,
        maxEdgeLen = 7.5,
        shells = 2,
        strokeWidth = 1.75,
        seed = 42,
        bgColor = "#111111",
        bgAlpha = 1,
        strokeColor = "#f4f4f0",
    }) {
        const rand = createPRNG(seed);
        const cx = width / 2;
        const cy = height / 2;
        const maxR = Math.min(width, height) * 0.42;
        const initNodes = 36;
        const initR = 38;

        let nodes = Array.from({ length: initNodes }, (_, i) => {
            const a = (i / initNodes) * Math.PI * 2;
            const wobble = 1 + (rand() - 0.5) * 0.25;
            return {
                x: cx + Math.cos(a) * initR * wobble,
                y: cy + Math.sin(a) * initR * wobble,
            };
        });

        const maxNodes = 650;
        const repSq = repulsionRadius * repulsionRadius;

        for (let iter = 0; iter < iterations; iter++) {
            const n = nodes.length;
            const forces = Array.from({ length: n }, () => ({ fx: 0, fy: 0 }));

            // Repulsion + spring attraction
            for (let i = 0; i < n; i++) {
                const prev = nodes[(i - 1 + n) % n];
                const next = nodes[(i + 1) % n];
                // Pull toward midpoint of neighbors (curvature smoothing)
                forces[i].fx += ((prev.x + next.x) * 0.5 - nodes[i].x) * 0.28;
                forces[i].fy += ((prev.y + next.y) * 0.5 - nodes[i].y) * 0.28;

                for (let j = i + 2; j < n; j++) {
                    if (i === 0 && j === n - 1) continue;
                    const dx = nodes[i].x - nodes[j].x;
                    const dy = nodes[i].y - nodes[j].y;
                    const dSq = dx * dx + dy * dy;
                    if (dSq > 0.01 && dSq < repSq) {
                        const d = Math.sqrt(dSq);
                        const push = ((repulsionRadius - d) / repulsionRadius) * 0.65;
                        const ux = (dx / d) * push;
                        const uy = (dy / d) * push;
                        forces[i].fx += ux;
                        forces[i].fy += uy;
                        forces[j].fx -= ux;
                        forces[j].fy -= uy;
                    }
                }
            }

            // Apply forces and clamp within boundary
            for (let i = 0; i < n; i++) {
                nodes[i].x += forces[i].fx;
                nodes[i].y += forces[i].fy;
                const dx = nodes[i].x - cx;
                const dy = nodes[i].y - cy;
                const dist = Math.hypot(dx, dy);
                if (dist > maxR) {
                    nodes[i].x = cx + (dx / dist) * maxR;
                    nodes[i].y = cy + (dy / dist) * maxR;
                }
            }

            // Subdivide long edges
            if (nodes.length < maxNodes) {
                const nextGen = [];
                for (let i = 0; i < nodes.length; i++) {
                    const a = nodes[i];
                    const b = nodes[(i + 1) % nodes.length];
                    nextGen.push(a);
                    if (Math.hypot(b.x - a.x, b.y - a.y) > maxEdgeLen && nextGen.length < maxNodes) {
                        nextGen.push({
                            x: (a.x + b.x) * 0.5 + (rand() - 0.5) * 0.5,
                            y: (a.y + b.y) * 0.5 + (rand() - 0.5) * 0.5,
                        });
                    }
                }
                nodes = nextGen;
            }
        }

        const entries = [];
        for (let s = 0; s < shells; s++) {
            const scale = 1 - s * 0.14;
            const opacity = Math.max(0.2, Math.round((1 - s * 0.22) * 5) / 5);
            const pts = nodes.map((pt) => ({
                x: cx + (pt.x - cx) * scale,
                y: cy + (pt.y - cy) * scale,
            }));

            // Smooth closed Catmull-like quadratic spline
            let d = "";
            for (let i = 0; i < pts.length; i++) {
                const p0 = pts[i];
                const p1 = pts[(i + 1) % pts.length];
                const mx = (p0.x + p1.x) * 0.5;
                const my = (p0.y + p1.y) * 0.5;
                if (i === 0) {
                    const prev = pts[pts.length - 1];
                    d += `M${f((prev.x + p0.x) * 0.5)} ${f((prev.y + p0.y) * 0.5)} `;
                }
                d += `Q${f(p0.x)} ${f(p0.y)} ${f(mx)} ${f(my)} `;
            }
            d += "Z";
            entries.push({ key: opacity, d: d.trim() });
        }

        const merged = mergeByBucket(
            entries,
            (opacity, d) => `<path d="${d}" stroke-opacity="${opacity}"/>`
        );

        const body = `<g id="coral-loop" fill="none" stroke="${strokeColor}" stroke-width="${f(strokeWidth)}" stroke-linejoin="round">\n    ${merged}\n  </g>`;
        return wrapSVG({ width, height, bgColor, bgAlpha, body });
    },
};