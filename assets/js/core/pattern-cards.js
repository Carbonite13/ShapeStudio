/*
 * pattern-cards.js
 * Renders the gallery cards: a top ~70% dynamic canvas preview, a bottom ~30%
 * title + description block, and a hover overlay that slides in from the left
 * with a right arrow that lights up and doubles as the link into the pattern's page.
 *
 * ---------------------------------------------------------------------------
 * CUSTOMIZE HERE
 * ---------------------------------------------------------------------------
 * PATTERN_LIST - one entry per real pattern, shape:
 *   {
 *     name: string,             // card title
 *     description: string,      // one-line blurb under the title
 *     href: string,              // page/route the card links to
 *     render(ctx, w, h, t)        // draws one frame into the preview canvas.
 *                                 //   ctx: CanvasRenderingContext2D
 *                                 //   w,h: canvas box size in CSS px
 *                                 //   t:   ms elapsed since this card's preview started
 *                                 // omit `render` to fall back to an empty dashed slot
 *   }
 * EMPTY_SLOT_COUNT - how many blank placeholder cards pad the grid out to,
 * whenever PATTERN_LIST has fewer entries than that.
 * ---------------------------------------------------------------------------
 */
const EMPTY_SLOT_COUNT = 8;

const PATTERN_LIST = [
  { name: "ssss", description: "ssss", href: "#" },
  /* example entry - copy, rename, and point render() at the real pattern engine:
  {
    name: 'Truchet Tiles',
    description: 'Randomised two-tile weave, reseeded per render.',
    href: '/patterns/truchet',
    render: (ctx, w, h, t) => {
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, Math.min(w, h) / 3, 0, (t / 1000) % (Math.PI * 2));
      ctx.stroke();
    }
  }
  */
];

/* renderPatternGrid(container, patterns?, slotCount?) -> void */
export function renderPatternGrid(container, patterns = PATTERN_LIST, slotCount = EMPTY_SLOT_COUNT) {
  container.innerHTML = '';
  const total = Math.max(slotCount, patterns.length);
  for (let i = 0; i < total; i++) {
    const pattern = patterns[i];
    container.appendChild(pattern ? buildCard(pattern) : buildEmptySlot());
  }
}

/* builds one populated card: preview canvas + info block + hover overlay */
function buildCard(pattern) {
  const card = document.createElement('a');
  card.className = 'pattern-card';
  card.href = pattern.href || '#';

  const preview = document.createElement('div');
  preview.className = 'pattern-card__preview';
  const canvas = document.createElement('canvas');
  preview.appendChild(canvas);

  const info = document.createElement('div');
  info.className = 'pattern-card__info';
  info.innerHTML = `<h3 class="pattern-card__title">${pattern.name}</h3><p class="pattern-card__desc">${pattern.description || ''}</p>`;

  const hover = document.createElement('div');
  hover.className = 'pattern-card__hover';
  hover.innerHTML = '<span class="pattern-card__arrow">&#8594;</span>';

  card.append(preview, info, hover);
  if (pattern.render) runPreview(canvas, pattern.render);
  return card;
}

/* empty dashed placeholder - keeps the grid's layout before real patterns are registered */
function buildEmptySlot() {
  const card = document.createElement('div');
  card.className = 'pattern-card pattern-card--empty';
  card.innerHTML = '<div class="pattern-card__preview"></div>'
    + '<div class="pattern-card__info"><span class="pattern-card__title">Empty Slot</span></div>';
  return card;
}

/* drives a pattern's render(ctx, w, h, t) loop, sized to the canvas's own box;
   pauses automatically while the card is scrolled off-screen */
function runPreview(canvas, render) {
  const ctx = canvas.getContext('2d');
  let raf = null, start;

  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const { width, height } = canvas.getBoundingClientRect();
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const frame = (now) => {
    if (!start) start = now;
    render(ctx, canvas.clientWidth, canvas.clientHeight, now - start);
    raf = requestAnimationFrame(frame);
  };

  resize();
  addEventListener('resize', resize);

  const io = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting && raf === null) raf = requestAnimationFrame(frame);
    else if (!entry.isIntersecting && raf !== null) { cancelAnimationFrame(raf); raf = null; }
  });
  io.observe(canvas);
}
