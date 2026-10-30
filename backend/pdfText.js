import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

/** Extract embedded PDF text. Scanned images require a separate OCR service. */
export async function extractPdfText(buffer) {
  const task = getDocument({data: new Uint8Array(buffer), useSystemFonts: true});
  try {
    const doc = await task.promise;
    const pages = [];
    for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber++) {
      const page = await doc.getPage(pageNumber);
      const content = await page.getTextContent();
      pages.push(content.items.filter(item => 'str' in item).map(item => item.str).join(' '));
    }
    return pages.join('\n');
  } finally {
    await task.destroy();
  }
}
