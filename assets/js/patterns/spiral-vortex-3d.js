import { createPRNG } from "../core/prng.js";
import { f, mergeByBucket, wrapSVG } from "../core/svg-helpers.js";

export default {
    name: "3D Spiral Vortex",
    params: [
        { id: "strands", type: "range", label: "Spiral Strands", min: 1, max: 16, step: 1, default: 6 },
        { id: "turns", type: "range", label: "Helix Turns", min: 2, max: 14, step: 0.5, default: 6.5 },
        { id: "vortexTaper", type: "range", label: "Cone Funnel", min: 0.1, max: 1.5, step: 0.05, default: 0.85 },
        { id: "tiltX", type: "range", label: "3D Tilt Angle", min: 0.1, max: 1.35, step: 0.05, default: 0.65 },
        { id: "waveRipple", type: "range", label: "Radial Wave", min: 0, max: 35, step: 1, default: 12 },
        { id: "fov", type: "range", label: "Perspective Depth", min: 250, max: 1200, step: 50, default: 550 },
        { id: "strokeWidth", type: "range", label: "Line Weight", min: 0.5, max: 4, step: 0.25, default: 1.5 },
        { id: "showRings", type: "checkbox", label: "Cross Ribs", default: true },
        { id: "seed", type: "range", label: "Random Seed", min: 1, max: 999, step: 1, default: 42 },
    ],
    generate({
        width = 600,
        height = 600,
        strands = 6,
        turns = 6.5,
        vortexTaper = 0.85,
        tiltX = 0.65,
        waveRipple = 12,
        fov = 550,
        strokeWidth = 1.5,
        showRings = true,
        seed = 42,
        bgColor = "#111111",
        bgAlpha = 1,
        strokeColor = "#f4f4f0",
    }) {
        const rand = createPRNG(seed);
        const cx = width / 2;
        const cy = height / 2;
        const maxR = Math.min(width, height) * 0.36;
        const heightSpan = height * 0.62;
        const steps = Math.round(turns * 36);
        const phaseJitter = rand() * Math.PI * 2;

        const cosTilt = Math.cos(tiltX);
        const sinTilt = Math.sin(tiltX);

        // Project 3D (x, y, z) onto 2D screen with perspective scale
        const project = (x, y, z) => {
            const ry = y * cosTilt - z * sinTilt;
            const rz = y * sinTilt + z * cosTilt;
            const scale = fov / (fov + rz + 260);
            return {
                sx: cx + x * scale,
                sy: cy + ry * scale,
                depth: rz,
            };
        };

        const entries = [];
        const strandGrid = [];

        for (let s = 0; s < strands; s++) {
            const baseAngle = (s / strands) * Math.PI * 2 + phaseJitter;
            const pts = [];

            for (let i = 0; i <= steps; i++) {
                const t = i / steps; // 0 = bottom/inner, 1 = top/outer
                const theta = baseAngle + t * turns * Math.PI * 2;

                // Radius expands with taper + harmonic radial ripple
                const envelope = Math.pow(t, vortexTaper);
                const ripple = Math.sin(t * Math.PI * 6 + s) * waveRipple * t;
                const r = 14 + envelope * maxR + ripple;

                const x = Math.cos(theta) * r;
                const z = Math.sin(theta) * r;
                const y = (0.5 - t) * heightSpan;

                pts.push(project(x, y, z));
            }

            strandGrid.push(pts);

            // Bucket segments by projected Z depth for 3D atmospheric fade
            for (let i = 0; i < pts.length - 1; i++) {
                const p1 = pts[i];
                const p2 = pts[i + 1];
                const avgZ = (p1.depth + p2.depth) * 0.5;
                const normDepth = Math.max(0, Math.min(1, (avgZ + maxR) / (maxR * 2)));
                const opacity = Math.min(1, Math.max(0.18, Math.round((1 - normDepth * 0.75) * 5) / 5));

                entries.push({
                    key: opacity,
                    d: `M${f(p1.sx)} ${f(p1.sy)} L${f(p2.sx)} ${f(p2.sy)}`,
                });
            }
        }

        // Optional structural cross-ribs connecting adjacent spiral strands
        if (showRings && strands >= 3) {
            const ribStep = Math.max(4, Math.floor(steps / 18));
            for (let i = ribStep; i < steps; i += ribStep) {
                for (let s = 0; s < strands; s++) {
                    const p1 = strandGrid[s][i];
                    const p2 = strandGrid[(s + 1) % strands][i];
                    const avgZ = (p1.depth + p2.depth) * 0.5;
                    const normDepth = Math.max(0, Math.min(1, (avgZ + maxR) / (maxR * 2)));
                    const opacity = Math.min(0.6, Math.max(0.15, Math.round((0.55 - normDepth * 0.4) * 5) / 5));

                    entries.push({
                        key: opacity,
                        d: `M${f(p1.sx)} ${f(p1.sy)} L${f(p2.sx)} ${f(p2.sy)}`,
                    });
                }
            }
        }

        const merged = mergeByBucket(
            entries,
            (opacity, d) => `<path d="${d}" stroke-opacity="${opacity}"/>`
        );

        const body = `<g id="spiral-vortex-3d" fill="none" stroke="${strokeColor}" stroke-width="${f(strokeWidth)}" stroke-linecap="round">\n    ${merged}\n  </g>`;
        return wrapSVG({ width, height, bgColor, bgAlpha, body });
    },
};