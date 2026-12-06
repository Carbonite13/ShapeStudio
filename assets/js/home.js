/*
 * home.js
 * Entry point for pages/home.html. Wires the shared animated geometric field
 * and per-section fade-in/out on scroll.
 */
import { initGeoField } from './core/geo-pattern.js';

const field = initGeoField(document.getElementById('field-canvas'));
const gallery = document.getElementById('gallery');
const fieldCanvas = document.getElementById('field-canvas');

/* Fade each section's content in/out as it enters/leaves the viewport */
const contentObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => entry.target.classList.toggle('is-visible', entry.isIntersecting));
}, { threshold: 0.25 });

document.querySelectorAll('.panel__content').forEach((el) => contentObserver.observe(el));

/* Fade background field out when #gallery enters the viewport */
const galleryObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => fieldCanvas.classList.toggle('is-hidden', entry.isIntersecting));
}, { threshold: 0.5 });

galleryObserver.observe(gallery);

addEventListener('beforeunload', () => {
  field.stop();
});
