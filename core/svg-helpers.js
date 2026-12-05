export const f = (num) => String(Number(Number(num).toFixed(1)));

export function compoundPath(segments, attrs = "") {
  if (!segments.length) return "";
  return `<path d="${segments.join(" ")}" ${attrs}/>`;
}

export function mergeByBucket(entries, renderBucket) {
  const buckets = new Map();
  for (const { key, d } of entries) {
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(d);
  }
  return Array.from(buckets.entries())
    .map(([key, segments]) => renderBucket(key, segments.join(" ")))
    .join("\n  ");
}

export function wrapSVG({ width = 600, height = 600, bgColor = "#111111", bgAlpha = 1, body = "" }) {
  const alpha = Number(bgAlpha);
  let bgRect = "";

  if (alpha > 0) {
    const opacityAttr = alpha < 1 ? ` fill-opacity="${f(alpha)}"` : "";
    bgRect = `\n  <rect width="100%" height="100%" fill="${bgColor}"${opacityAttr}/>`;
  }

  const svgNs = ["http://", "www.w3.org", "/2000/svg"].join("");

  return `<svg xmlns="${svgNs}" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">${bgRect}
  ${body}
</svg>`;
}