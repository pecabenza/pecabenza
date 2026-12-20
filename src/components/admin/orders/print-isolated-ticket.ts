// A single isolated document prevents the admin layout from generating extra pages.
export async function printIsolatedTicket(ticket: HTMLElement): Promise<void> {
  const frame = document.createElement('iframe');
  frame.title = 'Impressão de pedido';
  frame.style.cssText = 'position:fixed;left:-10000px;top:0;width:400px;height:600px;border:0';
  document.body.appendChild(frame);
  try {
    const doc = frame.contentDocument;
    const win = frame.contentWindow;
    if (!doc || !win) throw new Error('Não foi possível preparar a impressão.');
    doc.open();
    doc.write('<!doctype html><html><head><meta charset="utf-8"><title>Pedido</title><style>@page{size:portrait;margin:0}html,body{margin:0;padding:0;background:white}*{box-sizing:border-box}</style></head><body></body></html>');
    doc.close();
    const clone = ticket.cloneNode(true) as HTMLElement;
    const originals = [ticket, ...Array.from(ticket.querySelectorAll<HTMLElement>('*'))];
    const copies = [clone, ...Array.from(clone.querySelectorAll<HTMLElement>('*'))];
    originals.forEach((element, index) => {
      const computed = window.getComputedStyle(element);
      const target = copies[index];
      for (const property of ['display','font-family','font-size','font-weight','line-height','letter-spacing','text-align','text-transform','color','background-color','border-top','border-bottom','border-left','border-right','padding','margin','width','max-width','height','max-height','flex-direction','flex-wrap','flex-shrink','flex-grow','justify-content','align-items','gap','white-space','overflow-wrap','object-fit','filter']) {
        target.style.setProperty(property, computed.getPropertyValue(property));
      }
      if (element instanceof HTMLImageElement && target instanceof HTMLImageElement) target.src = element.currentSrc || element.src;
    });
    clone.style.width = ticket.style.width;
    clone.style.padding = ticket.style.padding;
    clone.style.height = 'auto';
    clone.style.maxHeight = 'none';
    clone.style.maxWidth = '100%';
    clone.style.border = 'none';
    clone.style.boxShadow = 'none';
    clone.style.margin = '0';
    doc.body.appendChild(clone);
    await Promise.all(Array.from(doc.images).map(async (img) => {
      await Promise.race([img.decode().catch(() => undefined), new Promise<void>(resolve => setTimeout(resolve, 3000))]);
    }));
    await new Promise<void>((resolve, reject) => {
      const done = () => { win.removeEventListener('afterprint', done); resolve(); };
      win.addEventListener('afterprint', done, { once: true });
      try { win.focus(); win.print(); } catch (error) { win.removeEventListener('afterprint', done); reject(error); }
      // Browser implementations differ; avoid permanently locking the modal.
      setTimeout(done, 120000);
    });
  } finally {
    frame.remove();
  }
}
