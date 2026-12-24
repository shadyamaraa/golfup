// A picture file as the address it is stored as. This is V1's way
// (src/app.js: fileToWideImageDataURL), so that a picture uploaded from the
// console is what the same file uploaded from V1's admin page would be: it
// is drawn no wider than 1200 pixels, its shape kept, and written out as a
// JPEG. What is see-through in it comes out black, as on V1.

/** The widest an uploaded picture is stored. */
export const WIDEST = 1200;

/** Rejects for a file that is no picture, or one the browser cannot read or draw. */
export function pictureFromFile(file: File, widest = WIDEST, see = false): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) { reject(new Error('image required')); return; }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('read failed'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('decode failed'));
      img.onload = () => {
        const scale = Math.min(1, widest / img.width);
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const pen = canvas.getContext('2d');
        // A picture that says no size of its own (some drawings) has nothing to draw.
        if (!pen || !(w > 0 && h > 0)) { reject(new Error('nothing to draw')); return; }
        pen.drawImage(img, 0, 0, w, h);
        // A logo (`see`) keeps what is see-through in it: a PNG, not V1's JPEG, where it would come out black.
        resolve(see ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

/** What a picture kept inside a record may be: its longest side in pixels, the most letters it may take there, and what it is written as. */
export type Bounds = { side: number; most: number; as: 'image/webp' | 'image/jpeg'; quality: number };

/**
 * A picture file as a tournament keeps one (V1: src/media.js,
 * readImageFile): its longest side brought down to `side`, its shape kept. A
 * mark is written as WebP, which keeps what is see-through, and as PNG by a
 * browser that cannot; a photograph or a scan as JPEG, on white. Rejects
 * with 'too-big' where it still takes more than a record has room for, and
 * for a file that is no picture.
 */
export function pictureWithin(file: File, { side, most, as, quality }: Bounds): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) { reject(new Error('not-image')); return; }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('bad-image')); };
    img.onload = () => {
      URL.revokeObjectURL(url);
      const scale = Math.min(1, side / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const pen = canvas.getContext('2d');
      if (!pen || !(img.width > 0 && img.height > 0)) { reject(new Error('bad-image')); return; }
      if (as === 'image/jpeg') { pen.fillStyle = '#fff'; pen.fillRect(0, 0, w, h); }
      pen.drawImage(img, 0, 0, w, h);
      let out = canvas.toDataURL(as, quality);
      if (!out.startsWith(`data:${as}`)) out = canvas.toDataURL('image/png');
      if (out.length > most) reject(new Error('too-big'));
      else resolve(out);
    };
    img.src = url;
  });
}
