/*
 * home.js
 * Entry point for pages/home.html. Wires the shared animated geometric field,
 * per-section fade-in/out on scroll, and the pattern gallery grid.
 */
import { initGeoField } from './core/geo-pattern.js';
import { renderPatternGrid } from './core/pattern-cards.js';

const field = initGeoField(document.getElementById('field-canvas'));
const gallery = document.getElementById('gallery');
const fieldCanvas = document.getElementById('field-canvas');

/* fade each section's content in/out as it enters/leaves the viewport */
const contentObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => entry.target.classList.toggle('is-visible', entry.isIntersecting));
}, { threshold: 0.5 });

document.querySelectorAll('.panel__content').forEach((el) => contentObserver.observe(el));

/* fade the shared animated field out once the gallery section takes over */
const fieldObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => fieldCanvas.classList.toggle('is-hidden', entry.isIntersecting));
}, { threshold: 0.4 });

fieldObserver.observe(gallery);

renderPatternGrid(document.getElementById('pattern-grid'));

addEventListener('beforeunload', () => field.stop());
