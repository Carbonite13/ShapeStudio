import { createPRNG } from "../core/prng.js";
import { f, mergeByBucket, wrapSVG } from "../core/svg-helpers.js";

export default {
    name: "Flow Field",
    params: [
        { id: "lineCount", type: "range", label: "Streamlines", min: 50, max: 600, step: 10, default: 260 },
        { id: "noiseScale", type: "range", label: "Turbulence Scale", min: 0.002, max: 0.025, step: 0.001, default: 0.007 },
        { id: "curlStrength", type: "range", label: "Twist Multiplier", min: 0.5, max: 6, step: 0.25, default: 2.5 },
        { id: "steps", type: "range", label: "Ribbon Length", min: 10, max: 120, step: 5, default: 55 },
        { id: "stepLen", type: "range", label: "Step Size", min: 2, max: 10, step: 0.5, default: 4.5 },
        { id: "strokeWidth", type: "range", label: "Line Weight", min: 0.5, max: 4, step: 0.25, default: 1.25 },
        { id: "seed", type: "range", label: "Random Seed", min: 1, max: 999, step: 1, default: 42 },
    ],
    generate({
        width = 600,
        height = 600,
        lineCount = 260,
        noiseScale = 0.007,
        curlStrength = 2.5,
        steps = 55,
        stepLen = 4.5,
        strokeWidth = 1.25,
        seed = 42,
        bgColor = "#111111",
        bgAlpha = 1,
        strokeColor = "#f4f4f0",
    }) {
        const rand = createPRNG(seed);
        const pad = 32;

        // Seeded harmonic trig field (no external Perlin dependency needed)
        const p1 = rand() * Math.PI * 2;
        const p2 = rand() * Math.PI * 2;
        const p3 = rand() * Math.PI * 2;
        const fieldAngle = (x, y) => {
            const nx = x * noiseScale;
            const ny = y * noiseScale;
            const v =
                Math.sin(nx + p1) * Math.cos(ny + p2) +
                0.5 * Math.sin(nx * 2.1 - ny * 1.7 + p3) +
                0.25 * Math.cos(nx * 3.4 + ny * 2.9 - p1);
            return v * Math.PI * curlStrength;
        };

        const entries = [];
        for (let i = 0; i < lineCount; i++) {
            let x = pad + rand() * (width - pad * 2);
            let y = pad + rand() * (height - pad * 2);
            const pts = [`M${f(x)} ${f(y)}`];
            let validSteps = 0;

            for (let s = 0; s < steps; s++) {
                const a = fieldAngle(x, y);
                x += Math.cos(a) * stepLen;
                y += Math.sin(a) * stepLen;
                if (x < pad || x > width - pad || y < pad || y > height - pad) break;
                pts.push(`L${f(x)} ${f(y)}`);
                validSteps++;
            }

            if (validSteps > 3) {
                const opacity = Math.min(1, Math.max(0.2, Math.round((validSteps / steps) * 5) / 5));
                entries.push({ key: opacity, d: pts.join(" ") });
            }
        }

        const merged = mergeByBucket(
            entries,
            (opacity, d) => `<path d="${d}" stroke-opacity="${opacity}"/>`
        );

        const body = `<g id="streamlines" fill="none" stroke="${strokeColor}" stroke-width="${f(strokeWidth)}" stroke-linecap="round" stroke-linejoin="round">\n    ${merged}\n  </g>`;
        return wrapSVG({ width, height, bgColor, bgAlpha, body });
    },
};