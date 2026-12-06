/*
 * geo-pattern.js
 * Draws a continuous, overlapping fish-scale field onto a <canvas> - the faded
 * background behind the hero and feature sections. Rows of half-circle "scales"
 * tile seamlessly (no pop-in/out at the edges), drift at a fixed real-time pace
 * so motion stays smooth across refresh rates, and brighten near the pointer.
 * Monochrome only - uses white at low alpha, never introduces color.
 * initGeoField(canvas) -> { stop(): void }
 */
export function initGeoField(canvas) {
  const ctx = canvas.getContext('2d');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scale = 46;               /* scale radius footprint */
  const rowStep = scale * 0.82;   /* vertical row spacing - overlaps the row above */
  const glowRadius = 220;         /* pointer influence radius in px */
  const mouse = { x: -9999, y: -9999 };
  let dpr, raf, last = 0, drift = 0;

  /* resize canvas to viewport, accounting for device pixel ratio */
  const resize = () => {
    dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = innerWidth * dpr;
    canvas.height = innerHeight * dpr;
    canvas.style.width = innerWidth + 'px';
    canvas.style.height = innerHeight + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const onMove = (e) => { mouse.x = e.clientX; mouse.y = e.clientY; };
  const onLeave = () => { mouse.x = mouse.y = -9999; };

  /* draw every scale row; rows alternate a half-width horizontal shift for the shingled look */
  const draw = () => {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    const margin = scale * 2;
    const rows = Math.ceil((innerHeight + margin * 2) / rowStep) + 1;
    const cols = Math.ceil((innerWidth + margin * 2) / scale) + 1;
    const yOffset = ((drift % rowStep) + rowStep) % rowStep; /* seamless wrap, no edge pop */

    for (let r = -1; r <= rows; r++) {
      const cy = r * rowStep - margin + yOffset;
      const xShift = (r % 2) ? scale / 2 : 0;
      for (let c = -1; c <= cols; c++) {
        const cx = c * scale - margin + xShift;
        const dist = Math.hypot(cx - mouse.x, cy - mouse.y);
        const glow = Math.max(0, 1 - dist / glowRadius);
        ctx.beginPath();
        ctx.arc(cx, cy, scale * 0.48, 0, Math.PI);
        ctx.strokeStyle = `rgba(255,255,255,${(0.05 + glow * 0.35).toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
  };

  /* real-time-paced drift so speed stays constant regardless of frame rate */
  const tick = (now) => {
    const dt = last ? now - last : 16;
    last = now;
    if (!reduceMotion) drift += dt * 0.012;
    draw();
    raf = requestAnimationFrame(tick);
  };

  resize();
  addEventListener('resize', resize);
  addEventListener('pointermove', onMove);
  addEventListener('pointerleave', onLeave);
  reduceMotion ? draw() : (raf = requestAnimationFrame(tick));

  return {
    stop: () => {
      cancelAnimationFrame(raf);
      removeEventListener('resize', resize);
      removeEventListener('pointermove', onMove);
      removeEventListener('pointerleave', onLeave);
    }
  };
}