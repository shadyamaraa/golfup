// A picture file as the address it is stored as. This is V1's way
// (src/app.js: fileToWideImageDataURL), so that a picture uploaded from the
// console is what the same file uploaded from V1's admin page would be: it
// is drawn no wider than 1200 pixels, its shape kept, and written out as a
// JPEG. What is see-through in it comes out black, as on V1 — unless a
// `ground` colour is given, which it is laid on first: a logo's see-through
// edges then come out white, as the chip it is shown on («Presented by»).

/** The widest an uploaded picture is stored. */
export const WIDEST = 1200;

/** Rejects for a file that is no picture, or one the browser cannot read or draw. */
export function pictureFromFile(file: File, widest = WIDEST, ground: string | null = null): Promise<string> {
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
        if (ground) { pen.fillStyle = ground; pen.fillRect(0, 0, w, h); }
        pen.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
