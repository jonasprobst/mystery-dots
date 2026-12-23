// Printing and saving. Knows nothing about the game: it takes a canvas and gets it to paper or into a file.
const FILES = (() => {
  const isApple =
    /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const insideClaude = Boolean(window.claude && window.claude.use);
  // Letter in the Americas, A4 everywhere else. px is the drawing size (200 dpi), pt the size inside a PDF.
  const usesLetter = /-(US|CA|MX|PH|CO|CL|VE)\b/i.test(navigator.language || '');
  const PAPER = usesLetter ? { px: [1700, 2200], pt: [612, 792] } : { px: [1654, 2339], pt: [595.28, 841.89] };

  const toBlob = (canvas, type, quality) => new Promise(resolve => canvas.toBlob(resolve, type, quality));

  // The smallest PDF that works: one page showing one JPEG.
  const toPdf = async canvas => {
    const jpeg = new Uint8Array(await (await toBlob(canvas, 'image/jpeg', 0.93)).arrayBuffer());
    const [w, h] = PAPER.pt;
    const drawing = `q ${w} 0 0 ${h} 0 0 cm /I Do Q`;
    const text = new TextEncoder();
    const parts = [],
      offsets = [];
    let length = 0;
    const add = part => {
      const bytes = typeof part === 'string' ? text.encode(part) : part;
      parts.push(bytes);
      length += bytes.length;
    };
    const object = (...body) => {
      offsets.push(length);
      add(`${offsets.length} 0 obj\n`);
      body.forEach(add);
      add('\nendobj\n');
    };
    add('%PDF-1.4\n');
    object('<</Type/Catalog/Pages 2 0 R>>');
    object('<</Type/Pages/Kids[3 0 R]/Count 1>>');
    object(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${w} ${h}]/Resources<</XObject<</I 4 0 R>>>>/Contents 5 0 R>>`);
    object(
      `<</Type/XObject/Subtype/Image/Width ${canvas.width}/Height ${canvas.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpeg.length}>>\nstream\n`,
      jpeg,
      '\nendstream',
    );
    object(`<</Length ${drawing.length}>>\nstream\n${drawing}\nendstream`);
    const xref = length;
    add(
      `xref\n0 6\n0000000000 65535 f \n${offsets.map(o => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`,
    );
    return new Blob(parts, { type: 'application/pdf' });
  };

  const share = async file => {
    try {
      await navigator.share({ files: [file] });
      return 'done';
    } catch (error) {
      if (error.name === 'AbortError') return 'cancelled';
      if (error.name === 'NotAllowedError') return 'again'; // Making the file took too long: the browser wants a new tap.
      throw error;
    }
  };
  const download = file => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = file.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
    return 'done';
  };
  // Inside a Claude artifact the page may not download or print by itself; it asks Claude to save the file.
  const claudeSave = insideClaude ? window.claude.use('downloads').catch(() => null) : null;
  const viaClaude = async file => {
    try {
      await (await claudeSave).save({ filename: file.name, data: file });
      return 'done';
    } catch (error) {
      if (error && error.code === 'declined') return 'cancelled';
      throw error;
    }
  };

  // Each returns 'done', 'cancelled' or 'again' (tap once more), and throws if it cannot work here.
  const save = file => {
    if (insideClaude) return viaClaude(file);
    if (isApple && navigator.canShare && navigator.canShare({ files: [file] })) return share(file);
    return download(file);
  };
  // iPhone and iPad print best from the share menu, everything else from the browser's own print window.
  const print = async (canvas, name) => {
    if (insideClaude || isApple) return save(new File([await toPdf(canvas)], name, { type: 'application/pdf' }));
    const paper = document.getElementById('paper');
    if (paper.src) URL.revokeObjectURL(paper.src);
    paper.src = URL.createObjectURL(await toBlob(canvas, 'image/png'));
    await paper.decode();
    window.print();
    return 'done';
  };

  return {
    PAPER,
    toBlob,
    toPdf,
    save,
    print,
    isApple,
    printNote: insideClaude
      ? 'To print, open the PDF and choose Print.'
      : isApple
        ? 'To print, choose Print in the next menu.'
        : '',
    ready: insideClaude ? claudeSave.then(Boolean) : Promise.resolve(true),
  };
})();
