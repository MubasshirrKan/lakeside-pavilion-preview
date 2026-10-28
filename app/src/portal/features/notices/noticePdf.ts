// Rasterise a letterhead sheet and save it as an A4 PDF. The browser shapes the
// Bangla text, so conjuncts render correctly without embedding a PDF font.

const A4_W = 210;
const A4_H = 297;

export async function downloadElementAsPdf(el: HTMLElement, filename: string): Promise<void> {
  const [{ toCanvas }, { jsPDF }] = await Promise.all([import('html-to-image'), import('jspdf')]);
  if (document.fonts?.ready) await document.fonts.ready;
  const canvas = await toCanvas(el, { pixelRatio: 2, backgroundColor: '#FFFDF8', cacheBust: true });

  const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
  const pageHeightPx = Math.floor((canvas.width * A4_H) / A4_W);

  if (canvas.height <= pageHeightPx * 1.02) {
    // one page: fit within A4, keeping proportions
    const h = Math.min(A4_H, (canvas.height * A4_W) / canvas.width);
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, A4_W, h);
  } else {
    // long notice: slice into A4 pages
    const slice = document.createElement('canvas');
    slice.width = canvas.width;
    const ctx = slice.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    for (let y = 0, page = 0; y < canvas.height; y += pageHeightPx, page++) {
      const h = Math.min(pageHeightPx, canvas.height - y);
      slice.height = h;
      ctx.fillStyle = '#FFFDF8';
      ctx.fillRect(0, 0, slice.width, h);
      ctx.drawImage(canvas, 0, y, canvas.width, h, 0, 0, canvas.width, h);
      if (page > 0) pdf.addPage();
      pdf.addImage(slice.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, A4_W, (h * A4_W) / canvas.width);
    }
  }
  pdf.save(filename);
}
