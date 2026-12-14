import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => resolve());
  });
}

export async function exportElementToPdf(
  element: HTMLElement,
  filename: string,
  backgroundColor = '#f8fafc'
): Promise<void> {
  const scrollNodes = Array.from(
    element.querySelectorAll<HTMLElement>('[data-pdf-scroll="true"]')
  );
  const stickyNodes = Array.from(
    element.querySelectorAll<HTMLElement>('.sticky')
  );

  const savedScrollStyles = scrollNodes.map((node) => ({
    node,
    overflowX: node.style.overflowX,
    overflowY: node.style.overflowY,
    overflow: node.style.overflow,
    maxHeight: node.style.maxHeight,
    height: node.style.height,
    scrollTop: node.scrollTop,
    scrollLeft: node.scrollLeft,
    clientWidthBefore: node.clientWidth,
  }));

  const savedStickyStyles = stickyNodes.map((node) => ({
    node,
    position: node.style.position,
  }));

  const savedElWidth = element.style.width;
  const savedElMinWidth = element.style.minWidth;

  try {
    const baseClientWidth = Math.max(element.clientWidth, 1);
    let requiredWidth = baseClientWidth;

    for (const saved of savedScrollStyles) {
      const { node, clientWidthBefore } = saved;
      node.scrollTop = 0;
      node.scrollLeft = 0;
      node.style.maxHeight = 'none';
      node.style.height = 'auto';
      node.style.overflowX = 'visible';
      node.style.overflowY = 'visible';
      node.style.overflow = 'visible';

      if (node.scrollWidth > clientWidthBefore && clientWidthBefore > 0) {
        const scaledWidth =
          Math.ceil(baseClientWidth * (node.scrollWidth / clientWidthBefore)) +
          48;
        if (scaledWidth > requiredWidth) {
          requiredWidth = scaledWidth;
        }
      } else if (node.scrollWidth + 48 > requiredWidth) {
        requiredWidth = node.scrollWidth + 48;
      }
    }

    for (const saved of savedStickyStyles) {
      saved.node.style.position = 'static';
    }

    if (requiredWidth > baseClientWidth) {
      element.style.width = `${requiredWidth}px`;
      element.style.minWidth = `${requiredWidth}px`;
    }

    await nextFrame();
    await nextFrame();

    const maxDim = Math.max(element.scrollWidth, element.scrollHeight, 1);
    const pixelRatio = Math.max(1, Math.min(2, 12000 / maxDim));

    const filter = (node: Node) => {
      if (node instanceof HTMLElement && node.dataset.pdfIgnore === 'true') {
        return false;
      }
      return true;
    };

    let dataUrl: string;
    try {
      dataUrl = await toPng(element, {
        pixelRatio,
        backgroundColor,
        cacheBust: true,
        filter,
      });
    } catch {
      dataUrl = await toPng(element, {
        pixelRatio,
        backgroundColor,
        skipFonts: true,
        filter,
      });
    }

    const img = await loadImage(dataUrl);
    const pageWidthMm = 297;
    const marginMm = 8;
    const contentWidthMm = pageWidthMm - marginMm * 2;
    const contentHeightMm =
      contentWidthMm * (img.naturalHeight / img.naturalWidth);
    const pageHeightMm = Math.max(210, Math.ceil(contentHeightMm + marginMm * 2));
    const orientation =
      pageWidthMm >= pageHeightMm ? 'landscape' : 'portrait';

    const pdf = new jsPDF({
      orientation,
      unit: 'mm',
      format: [pageWidthMm, pageHeightMm],
    });

    pdf.addImage(
      dataUrl,
      'PNG',
      marginMm,
      marginMm,
      contentWidthMm,
      contentHeightMm
    );

    const safeName = filename.toLowerCase().endsWith('.pdf')
      ? filename
      : `${filename}.pdf`;
    pdf.save(safeName);
  } finally {
    element.style.width = savedElWidth;
    element.style.minWidth = savedElMinWidth;
    for (const saved of savedStickyStyles) {
      saved.node.style.position = saved.position;
    }
    for (const saved of savedScrollStyles) {
      saved.node.style.overflowX = saved.overflowX;
      saved.node.style.overflowY = saved.overflowY;
      saved.node.style.overflow = saved.overflow;
      saved.node.style.maxHeight = saved.maxHeight;
      saved.node.style.height = saved.height;
      saved.node.scrollTop = saved.scrollTop;
      saved.node.scrollLeft = saved.scrollLeft;
    }
  }
}
