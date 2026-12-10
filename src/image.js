// Turn whatever the camera or gallery hands us into a small .webp before it
// ever touches the network. A 4 MB phone photo lands around 25-40 KB.

const DEFAULTS = {
  maxDim: 1280,
  maxBytes: 28 * 1024,
  minQuality: 0.38,
  startQuality: 0.82,
};

async function decode(file) {
  if (window.createImageBitmap) {
    try {
      return await createImageBitmap(file);
    } catch {
      /* fall through to the <img> path */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = url;
    });
    return img;
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}

function draw(source, maxDim) {
  const sw = source.width || source.naturalWidth;
  const sh = source.height || source.naturalHeight;
  const scale = Math.min(1, maxDim / Math.max(sw, sh));
  const w = Math.max(1, Math.round(sw * scale));
  const h = Math.max(1, Math.round(sh * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, w, h);
  return canvas;
}

function encode(canvas, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("encode failed"))),
      "image/webp",
      quality
    );
  });
}

export function formatBytes(bytes) {
  if (!bytes && bytes !== 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  return `${Math.round(bytes / 1024)} KB`;
}

/**
 * @returns {Promise<{file: File, bytes: number, width: number, height: number}>}
 */
export async function compressToWebp(file, options = {}) {
  const opts = { ...DEFAULTS, ...options };
  const source = await decode(file);
  let maxDim = opts.maxDim;
  let canvas = draw(source, maxDim);
  let quality = opts.startQuality;
  let blob = await encode(canvas, quality);

  // Walk the quality down first, then the resolution, until it fits the budget.
  while (blob.size > opts.maxBytes && quality > opts.minQuality) {
    quality = Math.max(opts.minQuality, quality - 0.08);
    blob = await encode(canvas, quality);
  }
  while (blob.size > opts.maxBytes && maxDim > 640) {
    maxDim = Math.round(maxDim * 0.8);
    canvas = draw(source, maxDim);
    blob = await encode(canvas, Math.min(quality, 0.62));
  }

  const base = (file.name || "photo").replace(/\.[^.]+$/, "");
  const out = new File([blob], `${base}.webp`, { type: "image/webp", lastModified: Date.now() });
  return { file: out, bytes: blob.size, width: canvas.width, height: canvas.height };
}
