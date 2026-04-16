import * as pdfjsLib from 'pdfjs-dist';
import type { PDFDocumentProxy } from 'pdfjs-dist';

// Configure PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

let currentDoc: PDFDocumentProxy | null = null;

export function getPageCount(): number {
  return currentDoc?.numPages ?? 0;
}

export async function loadPdf(data: ArrayBuffer): Promise<PDFDocumentProxy> {
  if (currentDoc) {
    currentDoc.destroy();
  }
  currentDoc = await pdfjsLib.getDocument({ data }).promise;
  return currentDoc;
}

// Track the current render pass so we can cancel if a new PDF is loaded mid-render
let renderGeneration = 0;

/**
 * Render all pages into the scroll-mode viewer container.
 * Yields to the event loop between pages to keep the UI responsive.
 */
export async function renderAllPages(container: HTMLElement): Promise<HTMLCanvasElement[]> {
  if (!currentDoc) throw new Error('No PDF loaded');

  const generation = ++renderGeneration;
  container.innerHTML = '';
  const canvases: HTMLCanvasElement[] = [];
  const scale = 1.5;

  for (let i = 1; i <= currentDoc.numPages; i++) {
    // Abort if a new PDF was loaded while we were rendering
    if (generation !== renderGeneration) return canvases;

    const page = await currentDoc.getPage(i);
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    canvas.dataset.pageNum = String(i);

    await page.render({ canvas, viewport }).promise;

    container.appendChild(canvas);
    canvases.push(canvas);

    // Yield to the event loop every few pages so the UI stays responsive
    if (i % 3 === 0) {
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  return canvases;
}

/**
 * Render a single page onto the provided canvas (pagination mode).
 */
export async function renderPage(canvas: HTMLCanvasElement, pageNum: number): Promise<void> {
  if (!currentDoc) throw new Error('No PDF loaded');
  if (pageNum < 1 || pageNum > currentDoc.numPages) return;

  const page = await currentDoc.getPage(pageNum);

  // Scale to fit the available space
  const container = canvas.parentElement!;
  const maxWidth = Math.min(800, container.clientWidth - 40);
  const maxHeight = container.clientHeight - 40;

  const unscaledViewport = page.getViewport({ scale: 1 });
  const scaleW = maxWidth / unscaledViewport.width;
  const scaleH = maxHeight / unscaledViewport.height;
  const scale = Math.min(scaleW, scaleH);

  const viewport = page.getViewport({ scale });
  canvas.width = viewport.width;
  canvas.height = viewport.height;

  await page.render({ canvas, viewport }).promise;
}
