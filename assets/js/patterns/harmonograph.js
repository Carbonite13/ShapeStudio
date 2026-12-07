import { createPRNG } from "../core/prng.js";
import { f, mergeByBucket, wrapSVG } from "../core/svg-helpers.js";

export default {
    name: "Harmonograph Ribbon",
    params: [
        { id: "freqX", type: "range", label: "X Frequency", min: 1, max: 6, step: 0.02, default: 2.02 },
        { id: "freqY", type: "range", label: "Y Frequency", min: 1, max: 6, step: 0.02, default: 3.0 },
        { id: "damping", type: "range", label: "Decay Rate", min: 0.001, max: 0.015, step: 0.001, default: 0.004 },
        { id: "phaseShift", type: "range", label: "Phase Offset", min: 0, max: 6.28, step: 0.1, default: 1.5 },
        { id: "turns", type: "range", label: "Orbit Cycles", min: 15, max: 90, step: 5, default: 45 },
        { id: "strokeWidth", type: "range", label: "Line Weight", min: 0.5, max: 3, step: 0.25, default: 1.0 },
        { id: "seed", type: "range", label: "Harmonic Seed", min: 1, max: 999, step: 1, default: 42 },
    ],
    generate({
        width = 600,
        height = 600,
        freqX = 2.02,
        freqY = 3.0,
        damping = 0.004,
        phaseShift = 1.5,
        turns = 45,
        strokeWidth = 1.0,
        seed = 42,
        bgColor = "#111111",
        bgAlpha = 1,
        strokeColor = "#f4f4f0",
    }) {
        const rand = createPRNG(seed);
        const cx = width / 2;
        const cy = height / 2;
        const ampX = (width - 80) * 0.26;
        const ampY = (height - 80) * 0.26;

        // Secondary rotary pendulum frequencies seeded deterministically
        const f3 = Math.round(1 + rand() * 4) + (rand() - 0.5) * 0.04;
        const f4 = Math.round(1 + rand() * 4) + (rand() - 0.5) * 0.04;
        const p3 = rand() * Math.PI * 2;
        const p4 = rand() * Math.PI * 2;

        const totalSteps = turns * 45;
        const dt = 0.06;
        const entries = [];

        let prevX = null;
        let prevY = null;

        for (let i = 0; i <= totalSteps; i++) {
            const t = i * dt;
            const decay = Math.exp(-damping * t);

            const x =
                cx +
                decay *
                (ampX * Math.sin(freqX * t + phaseShift) +
                    ampX * 0.85 * Math.sin(f3 * t + p3));
            const y =
                cy +
                decay *
                (ampY * Math.sin(freqY * t) +
                    ampY * 0.85 * Math.cos(f4 * t + p4));

            if (prevX !== null) {
                // Bucket by decay envelope so inner dense coils fade cleanly
                const opacity = Math.min(1, Math.max(0.2, Math.round(decay * 5) / 5));
                entries.push({
                    key: opacity,
                    d: `M${f(prevX)} ${f(prevY)} L${f(x)} ${f(y)}`,
                });
            }

            prevX = x;
            prevY = y;
        }

        const merged = mergeByBucket(
            entries,
            (opacity, d) => `<path d="${d}" stroke-opacity="${opacity}"/>`
        );

        const body = `<g id="harmonograph" fill="none" stroke="${strokeColor}" stroke-width="${f(strokeWidth)}" stroke-linecap="round" stroke-linejoin="round">\n    ${merged}\n  </g>`;
        return wrapSVG({ width, height, bgColor, bgAlpha, body });
    },
};