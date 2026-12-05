export function createSmoothSlider(container, { id, min = 0, max = 100, step = 1, value, onInput }) {
    const decimals = (String(step).split(".")[1] || "").length;
    const clamp = (v) => Math.min(max, Math.max(min, v));
    const quantize = (v) => {
        const snapped = Math.round((v - min) / step) * step + min;
        return Number(clamp(snapped).toFixed(decimals));
    };

    let currentValue = quantize(value ?? min);
    let targetPct = max === min ? 0 : ((currentValue - min) / (max - min)) * 100;
    let visualPct = targetPct;
    let rafId = null;

    container.className = "smooth-slider";
    container.setAttribute("role", "slider");
    container.setAttribute("tabindex", "0");
    container.setAttribute("aria-valuemin", String(min));
    container.setAttribute("aria-valuemax", String(max));
    container.setAttribute("aria-valuenow", String(currentValue));
    if (id) container.id = id;

    container.innerHTML = `
    <div class="ss-track">
      <div class="ss-fill"></div>
      <div class="ss-thumb"></div>
    </div>
  `;

    const track = container.querySelector(".ss-track");
    const fill = container.querySelector(".ss-fill");
    const thumb = container.querySelector(".ss-thumb");

    function renderFrame() {
        // Smooth exponential interpolation toward targetPct
        const diff = targetPct - visualPct;
        if (Math.abs(diff) < 0.08) {
            visualPct = targetPct;
            rafId = null;
        } else {
            visualPct += diff * 0.35;
            rafId = requestAnimationFrame(renderFrame);
        }

        fill.style.width = `${visualPct}%`;
        thumb.style.left = `${visualPct}%`;
    }

    function setFromRatio(ratio, emit = true) {
        const clampedRatio = Math.min(1, Math.max(0, ratio));
        const rawVal = min + clampedRatio * (max - min);
        const nextVal = quantize(rawVal);

        // Thumb tracks the pointer continuously within [0%, 100%]
        targetPct = clampedRatio * 100;
        if (!rafId) rafId = requestAnimationFrame(renderFrame);

        if (nextVal !== currentValue) {
            currentValue = nextVal;
            container.setAttribute("aria-valuenow", String(currentValue));
            if (emit && typeof onInput === "function") {
                onInput(currentValue);
            }
        }
    }

    function settleToQuantized() {
        targetPct = max === min ? 0 : ((currentValue - min) / (max - min)) * 100;
        if (!rafId) rafId = requestAnimationFrame(renderFrame);
    }

    let dragging = false;

    function pointerToRatio(e) {
        const rect = track.getBoundingClientRect();
        return rect.width > 0 ? (e.clientX - rect.left) / rect.width : 0;
    }

    container.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        dragging = true;
        container.classList.add("is-dragging");
        container.setPointerCapture(e.pointerId);
        setFromRatio(pointerToRatio(e), true);
    });

    container.addEventListener("pointermove", (e) => {
        if (!dragging) return;
        setFromRatio(pointerToRatio(e), true);
    });

    function endDrag() {
        if (!dragging) return;
        dragging = false;
        container.classList.remove("is-dragging");
        settleToQuantized();
    }

    container.addEventListener("pointerup", endDrag);
    container.addEventListener("pointercancel", endDrag);

    // Keyboard arrow support within [min, max]
    container.addEventListener("keydown", (e) => {
        let delta = 0;
        if (e.key === "ArrowRight" || e.key === "ArrowUp") delta = step;
        else if (e.key === "ArrowLeft" || e.key === "ArrowDown") delta = -step;
        else if (e.key === "Home") delta = min - currentValue;
        else if (e.key === "End") delta = max - currentValue;
        else return;

        e.preventDefault();
        const next = quantize(currentValue + delta);
        if (next !== currentValue) {
            currentValue = next;
            container.setAttribute("aria-valuenow", String(currentValue));
            settleToQuantized();
            if (typeof onInput === "function") onInput(currentValue);
        }
    });

    // Initial sync without animation lag
    fill.style.width = `${visualPct}%`;
    thumb.style.left = `${visualPct}%`;

    return {
        getValue: () => currentValue,
        setValue: (val) => {
            currentValue = quantize(val);
            container.setAttribute("aria-valuenow", String(currentValue));
            settleToQuantized();
        },
    };
}
