// Downscale an image data URL so KYC previews stay small (the data layer caps
// a document preview at ~300 KB).

export async function shrinkImage(dataUrl: string, maxEdge = 1100, quality = 0.78): Promise<string> {
  if (!dataUrl.startsWith('data:image/')) return dataUrl;
  const img = await loadImage(dataUrl);
  const scale = Math.min(1, maxEdge / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return dataUrl;
  ctx.drawImage(img, 0, 0, w, h);
  let out = canvas.toDataURL('image/jpeg', quality);
  let q = quality;
  while (out.length > 380_000 && q > 0.4) {
    q -= 0.1;
    out = canvas.toDataURL('image/jpeg', q);
  }
  if (out.length > 380_000) {
    // last resort: shrink further
    return shrinkImage(out, Math.round(maxEdge * 0.7), 0.7);
  }
  return out;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not read image'));
    img.src = src;
  });
}

export function captureFrame(video: HTMLVideoElement, maxEdge = 900): string | null {
  const w = video.videoWidth;
  const h = video.videoHeight;
  if (!w || !h) return null;
  const scale = Math.min(1, maxEdge / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  // mirror so the capture matches what the user saw
  ctx.translate(canvas.width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.8);
}
