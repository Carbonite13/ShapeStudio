import { createPRNG } from "../core/prng.js";
import { f, mergeByBucket, wrapSVG } from "../core/svg-helpers.js";

export default {
    name: "3D Wavy Mesh",
    params: [
        { id: "rows", type: "range", label: "Wave Ridges", min: 12, max: 64, step: 2, default: 34 },
        { id: "cols", type: "range", label: "Mesh Resolution", min: 20, max: 90, step: 2, default: 56 },
        { id: "amplitude", type: "range", label: "Wave Height", min: 10, max: 95, step: 2, default: 46 },
        { id: "frequency", type: "range", label: "Wave Frequency", min: 0.5, max: 4, step: 0.1, default: 1.8 },
        { id: "pitch", type: "range", label: "Camera Pitch", min: 0.25, max: 1.25, step: 0.05, default: 0.72 },
        { id: "yaw", type: "range", label: "Rotation Angle", min: -0.8, max: 0.8, step: 0.05, default: 0.35 },
        {
            id: "meshMode",
            type: "select",
            label: "Grid Style",
            options: [
                { label: "Contour Ribbons", value: "ribbons" },
                { label: "Full Wireframe", value: "wireframe" },
            ],
            default: "ribbons",
        },
        { id: "strokeWidth", type: "range", label: "Line Weight", min: 0.5, max: 3.5, step: 0.25, default: 1.25 },
        { id: "seed", type: "range", label: "Random Seed", min: 1, max: 999, step: 1, default: 42 },
    ],
    generate({
        width = 600,
        height = 600,
        rows = 34,
        cols = 56,
        amplitude = 46,
        frequency = 1.8,
        pitch = 0.72,
        yaw = 0.35,
        meshMode = "ribbons",
        strokeWidth = 1.25,
        seed = 42,
        bgColor = "#111111",
        bgAlpha = 1,
        strokeColor = "#f4f4f0",
    }) {
        const rand = createPRNG(seed);
        const cx = width / 2;
        const cy = height * 0.53;
        const spanW = width * 0.74;
        const spanD = height * 0.74;
        const fov = 680;

        const p1 = rand() * Math.PI * 2;
        const p2 = rand() * Math.PI * 2;

        const cosYaw = Math.cos(yaw);
        const sinYaw = Math.sin(yaw);
        const cosPitch = Math.cos(pitch);
        const sinPitch = Math.sin(pitch);

        const project = (x, y, z) => {
            // Rotate around Y (yaw)
            const x1 = x * cosYaw - z * sinYaw;
            const z1 = x * sinYaw + z * cosYaw;
            // Rotate around X (pitch)
            const y2 = y * cosPitch - z1 * sinPitch;
            const z2 = y * sinPitch + z1 * cosPitch;

            const scale = fov / (fov + z2 + 320);
            return {
                sx: cx + x1 * scale,
                sy: cy + y2 * scale,
                depth: z2,
            };
        };

        // Build projected 2D vertex grid from 3D wave surface
        const grid = [];
        for (let r = 0; r < rows; r++) {
            const v = r / (rows - 1) - 0.5; // -0.5 to 0.5
            const z = v * spanD;
            const rowPts = [];

            for (let c = 0; c < cols; c++) {
                const u = c / (cols - 1) - 0.5;
                const x = u * spanW;

                // Compound 3D wave height (radial swell + diagonal interference)
                const dist = Math.hypot(u * 2.2, v * 2.2);
                const primary = Math.sin(u * Math.PI * 2 * frequency + p1) * Math.cos(v * Math.PI * 2 * frequency + p2);
                const ripple = Math.cos(dist * Math.PI * 2.4 * frequency - p1) * 0.55;
                const falloff = Math.max(0.15, 1 - dist * 0.45);
                const y = -(primary + ripple) * amplitude * falloff;

                rowPts.push(project(x, y, z));
            }
            grid.push(rowPts);
        }

        const entries = [];
        const maxDepth = spanD * 0.65;

        // Primary horizontal wave ribbons
        for (let r = 0; r < rows; r++) {
            const row = grid[r];
            for (let c = 0; c < cols - 1; c++) {
                const a = row[c];
                const b = row[c + 1];
                const avgZ = (a.depth + b.depth) * 0.5;
                const normZ = Math.max(0, Math.min(1, (avgZ + maxDepth) / (maxDepth * 2)));
                const opacity = Math.min(1, Math.max(0.2, Math.round((1 - normZ * 0.72) * 5) / 5));

                entries.push({
                    key: opacity,
                    d: `M${f(a.sx)} ${f(a.sy)} L${f(b.sx)} ${f(b.sy)}`,
                });
            }
        }

        // Optional longitudinal cross-wires for full 3D mesh grid
        if (meshMode === "wireframe") {
            for (let c = 0; c < cols; c += 2) {
                for (let r = 0; r < rows - 1; r++) {
                    const a = grid[r][c];
                    const b = grid[r + 1][c];
                    const avgZ = (a.depth + b.depth) * 0.5;
                    const normZ = Math.max(0, Math.min(1, (avgZ + maxDepth) / (maxDepth * 2)));
                    const opacity = Math.min(0.65, Math.max(0.15, Math.round((0.55 - normZ * 0.4) * 5) / 5));

                    entries.push({
                        key: opacity,
                        d: `M${f(a.sx)} ${f(a.sy)} L${f(b.sx)} ${f(b.sy)}`,
                    });
                }
            }
        }

        const merged = mergeByBucket(
            entries,
            (opacity, d) => `<path d="${d}" stroke-opacity="${opacity}"/>`
        );

        const body = `<g id="wavy-mesh-3d" fill="none" stroke="${strokeColor}" stroke-width="${f(strokeWidth)}" stroke-linecap="round" stroke-linejoin="round">\n    ${merged}\n  </g>`;
        return wrapSVG({ width, height, bgColor, bgAlpha, body });
    },
};