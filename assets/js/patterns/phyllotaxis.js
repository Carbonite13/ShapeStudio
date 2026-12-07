import { f, mergeByBucket, wrapSVG } from "../core/svg-helpers.js";

export default {
    name: "Phyllotaxis Spiral",
    params: [
        { id: "count", type: "range", label: "Seed Count", min: 50, max: 600, step: 10, default: 280 },
        { id: "divergence", type: "range", label: "Divergence Angle", min: 130, max: 145, step: 0.1, default: 137.5 },
        { id: "growthExp", type: "range", label: "Radial Curve", min: 0.35, max: 0.85, step: 0.05, default: 0.5 },
        { id: "sizeScale", type: "range", label: "Element Size", min: 2, max: 14, step: 0.5, default: 6.5 },
        {
            id: "motif",
            type: "select",
            label: "Element Shape",
            options: [
                { label: "Circles", value: "circle" },
                { label: "Petals", value: "petal" },
                { label: "Arcs", value: "arc" },
            ],
            default: "petal",
        },
        { id: "strokeWidth", type: "range", label: "Stroke Weight", min: 0.5, max: 4, step: 0.25, default: 1.25 },
    ],
    generate({
        width = 600,
        height = 600,
        count = 280,
        divergence = 137.5,
        growthExp = 0.5,
        sizeScale = 6.5,
        motif = "petal",
        strokeWidth = 1.25,
        bgColor = "#111111",
        bgAlpha = 1,
        strokeColor = "#f4f4f0",
    }) {
        const cx = width / 2;
        const cy = height / 2;
        const maxR = Math.min(width, height) * 0.44;
        const radStep = (divergence * Math.PI) / 180;
        const normDenom = Math.pow(count, growthExp);

        const entries = [];

        for (let i = 1; i <= count; i++) {
            const t = Math.pow(i, growthExp) / normDenom;
            const r = t * maxR;
            const theta = i * radStep;
            const x = cx + Math.cos(theta) * r;
            const y = cy + Math.sin(theta) * r;
            const sz = sizeScale * (0.35 + t * 0.85);
            const opacity = Math.min(1, Math.max(0.25, Math.round((0.3 + t * 0.7) * 5) / 5));

            let d;
            if (motif === "circle") {
                d = `M${f(x - sz)} ${f(y)} A${f(sz)} ${f(sz)} 0 1 0 ${f(x + sz)} ${f(y)} A${f(sz)} ${f(sz)} 0 1 0 ${f(x - sz)} ${f(y)}`;
            } else if (motif === "petal") {
                const tipX = x + Math.cos(theta) * sz * 1.8;
                const tipY = y + Math.sin(theta) * sz * 1.8;
                const perp = theta + Math.PI / 2;
                const c1x = x + Math.cos(theta) * sz * 0.8 + Math.cos(perp) * sz * 0.7;
                const c1y = y + Math.sin(theta) * sz * 0.8 + Math.sin(perp) * sz * 0.7;
                const c2x = x + Math.cos(theta) * sz * 0.8 - Math.cos(perp) * sz * 0.7;
                const c2y = y + Math.sin(theta) * sz * 0.8 - Math.sin(perp) * sz * 0.7;
                d = `M${f(x)} ${f(y)} Q${f(c1x)} ${f(c1y)} ${f(tipX)} ${f(tipY)} Q${f(c2x)} ${f(c2y)} ${f(x)} ${f(y)}`;
            } else {
                const a1 = theta - 0.6;
                const a2 = theta + 0.6;
                const x1 = x + Math.cos(a1) * sz;
                const y1 = y + Math.sin(a1) * sz;
                const x2 = x + Math.cos(a2) * sz;
                const y2 = y + Math.sin(a2) * sz;
                d = `M${f(x1)} ${f(y1)} A${f(sz)} ${f(sz)} 0 0 1 ${f(x2)} ${f(y2)}`;
            }

            entries.push({ key: opacity, d });
        }

        const merged = mergeByBucket(
            entries,
            (opacity, d) => `<path d="${d}" stroke-opacity="${opacity}"/>`
        );

        const body = `<g id="phyllotaxis" fill="none" stroke="${strokeColor}" stroke-width="${f(strokeWidth)}" stroke-linecap="round">\n    ${merged}\n  </g>`;
        return wrapSVG({ width, height, bgColor, bgAlpha, body });
    },
};