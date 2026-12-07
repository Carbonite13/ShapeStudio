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

// logic to handle the list insertion for patterns

const IMAGES_DIR = "/assets/res/"
const IMAGE_CANVAS = document.getElementById("specimen-img")
const SPEC_LIST = document.getElementById('specimen-table-list');
const SPEC_METADATA = document.getElementById('specimen-table-meta');
const SPEC_METADATA_TITLE = SPEC_METADATA.querySelector('h2');
const SPEC_METADATA_DESC = SPEC_METADATA.querySelector('p');

const ITEMS = [
  { name: "Test", title: "something", description: "Test", image: IMAGES_DIR + "test-1.svg" },
  { name: "Test", title: "something", description: "Test", image: IMAGES_DIR + "test-2.svg" },
  { name: "Test", title: "something", description: "Test", image: IMAGES_DIR + "test-2.svg" }
]

// set defaults
IMAGE_CANVAS.src = IMAGES_DIR + "default.svg";
SPEC_METADATA_TITLE.innerText = "Shape Studio";
SPEC_METADATA_DESC.innerText = "Hover over the list to view patterns";


function parseList(patterns) {
  for (const { name, title, description, image } of patterns) {
    // create the list element
    let item = document.createElement('div')
    item.classList.add('item')

    // create the name para
    let spec_name = document.createElement('p')
    spec_name.classList.add('name')
    spec_name.innerText = name

    item.appendChild(spec_name)

    SPEC_LIST.appendChild(item);

    item.addEventListener('mouseenter', () => {
      IMAGE_CANVAS.src = image;
      SPEC_METADATA_TITLE.innerText = title;
      SPEC_METADATA_DESC.innerText = description;
    })
  }
}

parseList(ITEMS);