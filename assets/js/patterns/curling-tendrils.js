import { createPRNG } from "../core/prng.js";
import { f, mergeByBucket, wrapSVG } from "../core/svg-helpers.js";

export default {
    name: "Curling Tendrils",
    params: [
        { id: "roots", type: "range", label: "Root Count", min: 1, max: 20, step: 1, default: 6 },
        { id: "maxDepth", type: "range", label: "Branch Depth", min: 1, max: 6, step: 1, default: 4 },
        { id: "branchProb", type: "range", label: "Branch Probability", min: 0, max: 0.25, step: 0.01, default: 0.08 },
        { id: "curveness", type: "range", label: "Curveness", min: 0, max: 2, step: 0.05, default: 0.85 },
        { id: "twirlTightness", type: "range", label: "Twirl Spiral", min: -0.25, max: 0.25, step: 0.01, default: 0.09 },
        { id: "maxWidth", type: "range", label: "Base Width", min: 1, max: 16, step: 0.5, default: 7 },
        { id: "minWidthThreshold", type: "range", label: "Width Threshold", min: 0.2, max: 5, step: 0.1, default: 0.6 },
        { id: "taperRate", type: "range", label: "Taper Speed", min: 0.92, max: 0.995, step: 0.005, default: 0.97 },
        {
            id: "originMode",
            type: "select",
            label: "Origin Layout",
            options: [
                { label: "Center Burst", value: "center" },
                { label: "Bottom Growth", value: "bottom" },
                { label: "Scattered Seeds", value: "random" },
            ],
            default: "center",
        },
        { id: "showTips", type: "checkbox", label: "Curl Nodes", default: true },
        { id: "seed", type: "range", label: "Random Seed", min: 1, max: 999, step: 1, default: 42 },
    ],
    generate({
        width = 600,
        height = 600,
        roots = 6,
        maxDepth = 4,
        branchProb = 0.08,
        curveness = 0.85,
        twirlTightness = 0.09,
        maxWidth = 7,
        minWidthThreshold = 0.6,
        taperRate = 0.97,
        originMode = "center",
        showTips = true,
        seed = 42,
        bgColor = "#111111",
        bgAlpha = 1,
        strokeColor = "#f4f4f0",
    }) {
        const rand = createPRNG(seed);
        const pad = 32;
        const stepLen = 7;
        const maxStepsPerBranch = 110;
        const maxTotalBranches = 320; // Safety cap to keep SVG lightweight

        const segmentEntries = [];
        const tipNodes = [];
        const queue = [];

        // Seed initial root tendrils based on layout mode
        for (let i = 0; i < roots; i++) {
            let x, y, angle;
            if (originMode === "center") {
                x = width / 2 + (rand() - 0.5) * 20;
                y = height / 2 + (rand() - 0.5) * 20;
                angle = (i / roots) * Math.PI * 2 + (rand() - 0.5) * 0.4;
            } else if (originMode === "bottom") {
                x = pad + ((i + 0.5) / roots) * (width - pad * 2) + (rand() - 0.5) * 24;
                y = height - pad;
                angle = -Math.PI / 2 + (rand() - 0.5) * 0.5;
            } else {
                x = pad * 2 + rand() * (width - pad * 4);
                y = pad * 2 + rand() * (height - pad * 4);
                angle = rand() * Math.PI * 2;
            }

            queue.push({
                x,
                y,
                angle,
                width: maxWidth,
                depth: 0,
                spinDir: i % 2 === 0 ? 1 : -1,
                angVel: (rand() - 0.5) * 0.12 * curveness,
            });
        }

        let branchCount = 0;

        while (queue.length > 0 && branchCount < maxTotalBranches) {
            const b = queue.shift();
            branchCount++;

            let { x, y, angle, width: w, depth, spinDir, angVel } = b;
            let steps = 0;

            while (w >= minWidthThreshold && steps < maxStepsPerBranch) {
                // Accumulate organic wave + directional twirl spiral
                const organicWobble = (rand() - 0.5) * 0.14 * curveness;
                const spiralPull = twirlTightness * spinDir * (0.6 + curveness * 0.8);
                angVel = angVel * 0.88 + organicWobble + spiralPull * 0.25;
                angle += angVel;

                const nx = x + Math.cos(angle) * stepLen;
                const ny = y + Math.sin(angle) * stepLen;

                // Soft boundary turn-back so curls stay gracefully inside frame
                if (nx < pad || nx > width - pad || ny < pad || ny > height - pad) {
                    const toCenter = Math.atan2(height / 2 - y, width / 2 - x);
                    angle += Math.sin(toCenter - angle) * 0.35;
                }

                // Quantize stroke width into clean buckets for SVG path merging
                const widthBucket = Math.max(0.25, Math.round(w * 4) / 4);
                const cx = (x + nx) / 2 - (ny - y) * 0.2 * curveness;
                const cy = (y + ny) / 2 + (nx - x) * 0.2 * curveness;

                segmentEntries.push({
                    key: widthBucket,
                    d: `M${f(x)} ${f(y)} Q${f(cx)} ${f(cy)} ${f(nx)} ${f(ny)}`,
                });

                // Spawn child offshoot if above width threshold & within depth budget
                const childWidth = w * 0.68;
                if (
                    depth < maxDepth &&
                    steps > 8 &&
                    childWidth >= minWidthThreshold &&
                    rand() < branchProb &&
                    queue.length + branchCount < maxTotalBranches
                ) {
                    const forkSign = rand() > 0.5 ? 1 : -1;
                    const forkAngle = angle + forkSign * (0.45 + rand() * 0.45) * Math.max(0.4, curveness);
                    queue.push({
                        x: nx,
                        y: ny,
                        angle: forkAngle,
                        width: childWidth,
                        depth: depth + 1,
                        spinDir: -spinDir, // Alternate curl direction for balanced botanical S-curves
                        angVel: forkSign * 0.08 * curveness,
                    });
                }

                x = nx;
                y = ny;
                w *= taperRate;
                steps++;
            }

            if (showTips && steps > 4) {
                tipNodes.push({
                    x,
                    y,
                    r: Math.max(1.2, minWidthThreshold * 1.4),
                });
            }
        }

        const mergedBranches = mergeByBucket(
            segmentEntries,
            (strokeW, d) => `<path d="${d}" stroke-width="${strokeW}"/>`
        );

        const parts = [
            `<g id="tendrils" fill="none" stroke="${strokeColor}" stroke-linecap="round" stroke-linejoin="round">\n    ${mergedBranches}\n  </g>`,
        ];

        if (showTips && tipNodes.length > 0) {
            const circles = tipNodes
                .map((n) => `<circle cx="${f(n.x)}" cy="${f(n.y)}" r="${f(n.r)}"/>`)
                .join("\n    ");
            parts.push(`<g id="curl-tips" fill="${strokeColor}">\n    ${circles}\n  </g>`);
        }

        return wrapSVG({ width, height, bgColor, bgAlpha, body: parts.join("\n  ") });
    },
};