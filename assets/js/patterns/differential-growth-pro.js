import { createPRNG } from "../core/prng.js";
import { f, mergeByBucket, wrapSVG } from "../core/svg-helpers.js";

export default {
    name: "Differential Growth Pro",
    params: [
        {
            id: "seedShape",
            type: "select",
            label: "Seed Geometry",
            options: [
                { label: "Organic Ring", value: "circle" },
                { label: "Starburst", value: "star" },
                { label: "Infinity Loop", value: "figure8" },
                { label: "Open Ribbon", value: "open" },
            ],
            default: "star",
        },
        {
            id: "boundaryMode",
            type: "select",
            label: "Containment Field",
            options: [
                { label: "Circular Dish", value: "circle" },
                { label: "Square Frame", value: "square" },
                { label: "Free Expansion", value: "none" },
            ],
            default: "circle",
        },
        { id: "iterations", type: "range", label: "Growth Steps", min: 20, max: 260, step: 5, default: 140 },
        { id: "maxNodes", type: "range", label: "Max Cell Budget", min: 150, max: 1400, step: 50, default: 850 },
        { id: "repulsionRadius", type: "range", label: "Repulsion Radius", min: 8, max: 45, step: 1, default: 19 },
        { id: "repulsionForce", type: "range", label: "Repulsion Strength", min: 0.1, max: 1.5, step: 0.05, default: 0.65 },
        { id: "attractionForce", type: "range", label: "Spring Tension", min: 0.05, max: 0.6, step: 0.02, default: 0.28 },
        { id: "smoothing", type: "range", label: "Laplacian Smooth", min: 0, max: 0.6, step: 0.05, default: 0.2 },
        { id: "maxEdgeLen", type: "range", label: "Split Threshold", min: 3.5, max: 16, step: 0.5, default: 6.5 },
        { id: "growthBias", type: "range", label: "Tip Growth Bias", min: 0, max: 1, step: 0.05, default: 0.45 },
        { id: "noiseDrift", type: "range", label: "Organic Jitter", min: 0, max: 1.5, step: 0.05, default: 0.35 },
        { id: "shells", type: "range", label: "Nested Shells", min: 1, max: 8, step: 1, default: 4 },
        { id: "shellSpread", type: "range", label: "Shell Spacing", min: 0.03, max: 0.22, step: 0.01, default: 0.09 },
        { id: "shellTwist", type: "range", label: "Shell Phase Twist", min: -0.5, max: 0.5, step: 0.02, default: 0.08 },
        { id: "strokeWidth", type: "range", label: "Line Weight", min: 0.5, max: 5, step: 0.25, default: 1.5 },
        { id: "showNodes", type: "checkbox", label: "Show Cell Nodes", default: false },
        { id: "seed", type: "range", label: "Random Seed", min: 1, max: 999, step: 1, default: 42 },
    ],
    generate({
        width = 600,
        height = 600,
        seedShape = "star",
        boundaryMode = "circle",
        iterations = 140,
        maxNodes = 850,
        repulsionRadius = 19,
        repulsionForce = 0.65,
        attractionForce = 0.28,
        smoothing = 0.2,
        maxEdgeLen = 6.5,
        growthBias = 0.45,
        noiseDrift = 0.35,
        shells = 4,
        shellSpread = 0.09,
        shellTwist = 0.08,
        strokeWidth = 1.5,
        showNodes = false,
        seed = 42,
        bgColor = "#111111",
        bgAlpha = 1,
        strokeColor = "#f4f4f0",
    }) {
        const rand = createPRNG(seed);
        const cx = width / 2;
        const cy = height / 2;
        const pad = 34;
        const maxR = Math.min(width, height) * 0.5 - pad;
        const isClosed = seedShape !== "open";

        // 1. Initialize seed contour geometry
        const initCount = 48;
        const baseR = Math.min(width, height) * 0.11;
        let nodes = Array.from({ length: initCount }, (_, i) => {
            const t = i / (isClosed ? initCount : initCount - 1);
            const a = t * Math.PI * 2;
            const jitter = (rand() - 0.5) * 3;

            if (seedShape === "star") {
                const lobe = 1 + 0.45 * Math.cos(a * 5);
                return {
                    x: cx + Math.cos(a) * baseR * lobe + jitter,
                    y: cy + Math.sin(a) * baseR * lobe + jitter,
                };
            }
            if (seedShape === "figure8") {
                return {
                    x: cx + Math.sin(a) * baseR * 1.45 + jitter,
                    y: cy + Math.sin(a * 2) * baseR * 0.72 + jitter,
                };
            }
            if (seedShape === "open") {
                const span = Math.min(width, height) * 0.36;
                return {
                    x: cx + (t - 0.5) * span * 2,
                    y: cy + Math.sin(t * Math.PI * 3) * 26 + jitter,
                };
            }
            return {
                x: cx + Math.cos(a) * (baseR + jitter),
                y: cy + Math.sin(a) * (baseR + jitter),
            };
        });

        const repSq = repulsionRadius * repulsionRadius;

        // 2. Run cellular growth & spatial repulsion loop
        for (let iter = 0; iter < iterations; iter++) {
            const n = nodes.length;
            const forces = Array.from({ length: n }, () => ({ fx: 0, fy: 0 }));

            // Spatial hash grid for fast neighbor lookup at high node budgets
            const cellSize = Math.max(8, repulsionRadius);
            const grid = new Map();
            for (let i = 0; i < n; i++) {
                const gx = Math.floor(nodes[i].x / cellSize);
                const gy = Math.floor(nodes[i].y / cellSize);
                const key = `${gx},${gy}`;
                let bucket = grid.get(key);
                if (!bucket) {
                    bucket = [];
                    grid.set(key, bucket);
                }
                bucket.push(i);
            }

            for (let i = 0; i < n; i++) {
                const curr = nodes[i];
                const hasPrev = isClosed || i > 0;
                const hasNext = isClosed || i < n - 1;
                const prev = nodes[(i - 1 + n) % n];
                const next = nodes[(i + 1) % n];

                // Neighbor spring attraction + Laplacian curvature smoothing
                if (hasPrev && hasNext) {
                    const midX = (prev.x + next.x) * 0.5;
                    const midY = (prev.y + next.y) * 0.5;
                    forces[i].fx += (midX - curr.x) * (attractionForce + smoothing * 0.5);
                    forces[i].fy += (midY - curr.y) * (attractionForce + smoothing * 0.5);
                } else if (hasPrev) {
                    forces[i].fx += (prev.x - curr.x) * attractionForce * 0.5;
                    forces[i].fy += (prev.y - curr.y) * attractionForce * 0.5;
                } else if (hasNext) {
                    forces[i].fx += (next.x - curr.x) * attractionForce * 0.5;
                    forces[i].fy += (next.y - curr.y) * attractionForce * 0.5;
                }

                // Organic angular drift
                if (noiseDrift > 0) {
                    const driftAngle = Math.sin(curr.x * 0.025 + iter * 0.07) * Math.cos(curr.y * 0.025) * Math.PI * 2;
                    forces[i].fx += Math.cos(driftAngle) * noiseDrift * 0.25;
                    forces[i].fy += Math.sin(driftAngle) * noiseDrift * 0.25;
                }

                // Repulsion against nearby non-adjacent nodes via spatial grid
                const gx = Math.floor(curr.x / cellSize);
                const gy = Math.floor(curr.y / cellSize);
                for (let ox = -1; ox <= 1; ox++) {
                    for (let oy = -1; oy <= 1; oy++) {
                        const bucket = grid.get(`${gx + ox},${gy + oy}`);
                        if (!bucket) continue;

                        for (let b = 0; b < bucket.length; b++) {
                            const j = bucket[b];
                            if (j <= i) continue;
                            const ringDist = isClosed
                                ? Math.min(j - i, n - (j - i))
                                : j - i;
                            if (ringDist <= 2) continue;

                            const dx = curr.x - nodes[j].x;
                            const dy = curr.y - nodes[j].y;
                            const dSq = dx * dx + dy * dy;
                            if (dSq > 0.001 && dSq < repSq) {
                                const d = Math.sqrt(dSq);
                                const push = ((repulsionRadius - d) / repulsionRadius) * repulsionForce;
                                const ux = (dx / d) * push;
                                const uy = (dy / d) * push;
                                forces[i].fx += ux;
                                forces[i].fy += uy;
                                forces[j].fx -= ux;
                                forces[j].fy -= uy;
                            }
                        }
                    }
                }
            }

            // Integrate positions & apply containment boundary
            for (let i = 0; i < n; i++) {
                // Pin endpoints slightly on open ribbons so it anchors gracefully
                const edgeDamp = !isClosed && (i === 0 || i === n - 1) ? 0.25 : 1;
                nodes[i].x += forces[i].fx * edgeDamp;
                nodes[i].y += forces[i].fy * edgeDamp;

                if (boundaryMode === "circle") {
                    const dx = nodes[i].x - cx;
                    const dy = nodes[i].y - cy;
                    const dist = Math.hypot(dx, dy);
                    if (dist > maxR) {
                        nodes[i].x = cx + (dx / dist) * maxR;
                        nodes[i].y = cy + (dy / dist) * maxR;
                    }
                } else if (boundaryMode === "square") {
                    nodes[i].x = Math.max(pad, Math.min(width - pad, nodes[i].x));
                    nodes[i].y = Math.max(pad, Math.min(height - pad, nodes[i].y));
                }
            }

            // Subdivide stretched edges with curvature-aware tip growth bias
            if (nodes.length < maxNodes) {
                const nextGen = [];
                const edgeLimit = isClosed ? nodes.length : nodes.length - 1;
                for (let i = 0; i < edgeLimit; i++) {
                    const a = nodes[i];
                    const b = nodes[(i + 1) % nodes.length];
                    nextGen.push(a);

                    const len = Math.hypot(b.x - a.x, b.y - a.y);
                    const radialNorm = Math.min(1, Math.hypot((a.x + b.x) * 0.5 - cx, (a.y + b.y) * 0.5 - cy) / maxR);
                    const effectiveThreshold = maxEdgeLen * (1 - growthBias * 0.35 * radialNorm);

                    if (len > effectiveThreshold && nextGen.length < maxNodes) {
                        nextGen.push({
                            x: (a.x + b.x) * 0.5 + (rand() - 0.5) * 0.4,
                            y: (a.y + b.y) * 0.5 + (rand() - 0.5) * 0.4,
                        });
                    }
                }
                if (!isClosed) nextGen.push(nodes[nodes.length - 1]);
                nodes = nextGen;
            }
        }

        // 3. Render nested harmonic shells with quadratic spline smoothing
        const pathEntries = [];
        for (let s = 0; s < shells; s++) {
            const scale = Math.max(0.15, 1 - s * shellSpread);
            const twist = s * shellTwist;
            const cosT = Math.cos(twist);
            const sinT = Math.sin(twist);
            const opacity = Math.min(1, Math.max(0.18, Math.round((1 - (s / Math.max(1, shells)) * 0.72) * 5) / 5));

            const pts = nodes.map((pt) => {
                const dx = (pt.x - cx) * scale;
                const dy = (pt.y - cy) * scale;
                return {
                    x: cx + dx * cosT - dy * sinT,
                    y: cy + dx * sinT + dy * cosT,
                };
            });

            let d = "";
            if (isClosed) {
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
            } else {
                d += `M${f(pts[0].x)} ${f(pts[0].y)} `;
                for (let i = 1; i < pts.length - 1; i++) {
                    const mx = (pts[i].x + pts[i + 1].x) * 0.5;
                    const my = (pts[i].y + pts[i + 1].y) * 0.5;
                    d += `Q${f(pts[i].x)} ${f(pts[i].y)} ${f(mx)} ${f(my)} `;
                }
                const last = pts[pts.length - 1];
                d += `L${f(last.x)} ${f(last.y)}`;
            }

            pathEntries.push({ key: opacity, d: d.trim() });
        }

        const mergedPaths = mergeByBucket(
            pathEntries,
            (opacity, d) => `<path d="${d}" stroke-opacity="${opacity}"/>`
        );

        const parts = [
            `<g id="differential-growth" fill="none" stroke="${strokeColor}" stroke-width="${f(strokeWidth)}" stroke-linecap="round" stroke-linejoin="round">\n    ${mergedPaths}\n  </g>`,
        ];

        if (showNodes) {
            const circles = nodes
                .map((n) => `<circle cx="${f(n.x)}" cy="${f(n.y)}" r="${f(Math.max(1.2, strokeWidth * 0.9))}"/>`)
                .join("\n    ");
            parts.push(`<g id="growth-nodes" fill="${strokeColor}" fill-opacity="0.75">\n    ${circles}\n  </g>`);
        }

        return wrapSVG({ width, height, bgColor, bgAlpha, body: parts.join("\n  ") });
    },
};