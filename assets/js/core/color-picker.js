export function createColorPicker(container, { label, defaultHex = "#111111", defaultAlpha = 1, onChange }) {
    let { r, g, b } = hexToRgb(defaultHex);
    let a = defaultAlpha;
    let { h, s, v } = rgbToHsv(r, g, b);

    container.className = "color-picker-wrap";
    container.innerHTML = `
    <span class="cp-label">${label}</span>
    <button type="button" class="cp-trigger" aria-expanded="false">
      <span class="cp-swatch"></span>
      <span class="cp-hex-display"></span>
    </button>
    <div class="cp-popover" hidden>
      <div class="cp-wheel-row">
        <canvas class="cp-wheel" width="136" height="136"></canvas>
        <div class="cp-lightness-wrap">
          <input type="range" class="cp-lightness" min="0" max="100" step="1" value="${Math.round(v)}" title="Brightness" />
        </div>
      </div>
      <div class="cp-sliders">
        <label><span>R</span><input type="range" data-ch="r" min="0" max="255" step="1" value="${r}" /><span class="val" data-val="r">${r}</span></label>
        <label><span>G</span><input type="range" data-ch="g" min="0" max="255" step="1" value="${g}" /><span class="val" data-val="g">${g}</span></label>
        <label><span>B</span><input type="range" data-ch="b" min="0" max="255" step="1" value="${b}" /><span class="val" data-val="b">${b}</span></label>
        <label><span>A</span><input type="range" data-ch="a" min="0" max="1" step="0.01" value="${a}" /><span class="val" data-val="a">${a}</span></label>
      </div>
      <input type="text" class="cp-hex-input" maxlength="9" spellcheck="false" />
    </div>
  `;

    const trigger = container.querySelector(".cp-trigger");
    const swatch = container.querySelector(".cp-swatch");
    const hexDisplay = container.querySelector(".cp-hex-display");
    const popover = container.querySelector(".cp-popover");
    const canvas = container.querySelector(".cp-wheel");
    const ctx = canvas.getContext("2d");
    const brightnessInput = container.querySelector(".cp-lightness");
    const hexInput = container.querySelector(".cp-hex-input");

    document.body.appendChild(popover);

    function setSliderFill(input) {
        const min = parseFloat(input.min) || 0;
        const max = parseFloat(input.max) || 100;
        const val = parseFloat(input.value) || 0;
        const pct = max === min ? 0 : ((val - min) / (max - min)) * 100;
        input.style.setProperty("--fill", `${pct}%`);
    }

    function drawWheel() {
        const size = canvas.width;
        const radius = size / 2;
        const img = ctx.createImageData(size, size);
        const data = img.data;
        const displayV = Math.max(30, v);

        for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
                const dx = x - radius;
                const dy = y - radius;
                const dist = Math.hypot(dx, dy);
                if (dist <= radius) {
                    const angle = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
                    const sat = (dist / radius) * 100;
                    const rgb = hsvToRgb(angle, sat, displayV);
                    const idx = (y * size + x) * 4;
                    data[idx] = rgb.r;
                    data[idx + 1] = rgb.g;
                    data[idx + 2] = rgb.b;
                    data[idx + 3] = 255;
                }
            }
        }
        ctx.putImageData(img, 0, 0);

        const rad = (h * Math.PI) / 180;
        const markerDist = (s / 100) * (radius - 5);
        const mx = radius + Math.cos(rad) * markerDist;
        const my = radius + Math.sin(rad) * markerDist;

        ctx.beginPath();
        ctx.arc(mx, my, 4.5, 0, Math.PI * 2);
        ctx.strokeStyle = displayV > 65 && s < 40 ? "#09090b" : "#ffffff";
        ctx.lineWidth = 1.5;
        ctx.stroke();
    }

    function syncUI(emit = true) {
        const hex6 = rgbToHex(r, g, b);
        const alphaHex = Math.round(a * 255).toString(16).padStart(2, "0").toUpperCase();
        const fullHex = a < 1 ? `${hex6}${alphaHex}` : hex6;

        swatch.style.backgroundColor = `rgba(${r}, ${g}, ${b}, ${a})`;
        hexDisplay.textContent = fullHex;
        hexInput.value = fullHex;

        brightnessInput.value = Math.round(v);
        setSliderFill(brightnessInput);

        ["r", "g", "b", "a"].forEach((ch) => {
            const val = ch === "a" ? Number(a.toFixed(2)) : Math.round({ r, g, b }[ch]);
            const inp = popover.querySelector(`input[data-ch="${ch}"]`);
            inp.value = val;
            setSliderFill(inp);
            popover.querySelector(`span[data-val="${ch}"]`).textContent = val;
        });

        drawWheel();

        if (emit && onChange) {
            onChange({ hex: hex6, alpha: Number(a.toFixed(2)), rgba: `rgba(${r},${g},${b},${a})` });
        }
    }

    let dragging = false;
    function pickFromWheel(e) {
        const rect = canvas.getBoundingClientRect();
        const radius = rect.width / 2;
        const dx = e.clientX - rect.left - radius;
        const dy = e.clientY - rect.top - radius;
        const dist = Math.min(radius, Math.hypot(dx, dy));

        h = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
        s = (dist / radius) * 100;
        v = Number(brightnessInput.value);
        ({ r, g, b } = hsvToRgb(h, s, v));
        syncUI(true);
    }

    canvas.addEventListener("pointerdown", (e) => {
        dragging = true;
        canvas.setPointerCapture(e.pointerId);
        pickFromWheel(e);
    });
    canvas.addEventListener("pointermove", (e) => dragging && pickFromWheel(e));
    canvas.addEventListener("pointerup", () => (dragging = false));

    brightnessInput.addEventListener("input", () => {
        v = Number(brightnessInput.value);
        ({ r, g, b } = hsvToRgb(h, s, v));
        syncUI(true);
    });

    popover.querySelectorAll(".cp-sliders input").forEach((inp) => {
        inp.addEventListener("input", (e) => {
            const ch = e.target.dataset.ch;
            const val = parseFloat(e.target.value);
            if (ch === "a") {
                a = val;
            } else {
                if (ch === "r") r = val;
                if (ch === "g") g = val;
                if (ch === "b") b = val;
                ({ h, s, v } = rgbToHsv(r, g, b));
            }
            syncUI(true);
        });
    });

    hexInput.addEventListener("change", (e) => {
        const raw = e.target.value.trim().replace(/^#/, "");
        if (/^[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(raw)) {
            ({ r, g, b } = hexToRgb("#" + raw.slice(0, 6)));
            if (raw.length === 8) a = parseInt(raw.slice(6, 8), 16) / 255;
            ({ h, s, v } = rgbToHsv(r, g, b));
            syncUI(true);
        } else {
            syncUI(false);
        }
    });

    function positionPopover() {
        const rect = trigger.getBoundingClientRect();
        const popWidth = popover.offsetWidth || 236;
        const popHeight = popover.offsetHeight || 295;

        const left = Math.max(12, Math.min(rect.left, window.innerWidth - popWidth - 12));
        let top = rect.top - popHeight - 8;
        if (top < 12) top = rect.bottom + 8;

        popover.style.right = "auto";
        popover.style.bottom = "auto";
        popover.style.left = `${left}px`;
        popover.style.top = `${top}px`;
    }

    trigger.addEventListener("click", (e) => {
        e.stopPropagation();
        const isHidden = popover.hidden;
        document.querySelectorAll(".cp-popover, .cs-menu").forEach((el) => (el.hidden = true));
        popover.hidden = !isHidden;
        trigger.setAttribute("aria-expanded", String(!popover.hidden));
        if (!popover.hidden) positionPopover();
    });

    popover.addEventListener("click", (e) => e.stopPropagation());

    document.addEventListener("click", (e) => {
        if (!container.contains(e.target) && !popover.contains(e.target)) {
            popover.hidden = true;
            trigger.setAttribute("aria-expanded", "false");
        }
    });

    window.addEventListener("resize", () => {
        if (!popover.hidden) positionPopover();
    });

    syncUI(false);

    return {
        getValue: () => ({ hex: rgbToHex(r, g, b), alpha: Number(a.toFixed(2)) }),
        setValue: ({ hex, alpha = 1 }) => {
            ({ r, g, b } = hexToRgb(hex));
            a = alpha;
            ({ h, s, v } = rgbToHsv(r, g, b));
            syncUI(false);
        },
    };
}

function hexToRgb(hex) {
    const clean = hex.replace("#", "").trim();
    const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean.slice(0, 6);
    const n = parseInt(full, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function rgbToHex(r, g, b) {
    return "#" + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("").toUpperCase();
}

function rgbToHsv(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const d = max - min;
    let h = 0;
    const s = max === 0 ? 0 : (d / max) * 100;
    const v = max * 100;

    if (d !== 0) {
        if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
        else if (max === g) h = ((b - r) / d + 2) / 6;
        else h = ((r - g) / d + 4) / 6;
    }
    return { h: h * 360, s, v };
}

function hsvToRgb(h, s, v) {
    s /= 100; v /= 100;
    const c = v * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = v - c;
    let r1 = 0, g1 = 0, b1 = 0;

    if (h < 60) [r1, g1, b1] = [c, x, 0];
    else if (h < 120) [r1, g1, b1] = [x, c, 0];
    else if (h < 180) [r1, g1, b1] = [0, c, x];
    else if (h < 240) [r1, g1, b1] = [0, x, c];
    else if (h < 300) [r1, g1, b1] = [x, 0, c];
    else[r1, g1, b1] = [c, 0, x];

    return {
        r: Math.round((r1 + m) * 255),
        g: Math.round((g1 + m) * 255),
        b: Math.round((b1 + m) * 255),
    };
}
