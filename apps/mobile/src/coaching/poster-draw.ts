// How a picked picture is drawn for the steps that make a poster of it
// (@ubgolf/core/program-form: shrinkPicture, posterPictures), by the
// library the phone draws with — handed in, so that this can be tested
// without a phone (poster-pick.ts hands in expo-image-manipulator).
//
// One drawing is one try of the shared steps: the picture read no larger
// than the try asks — the library never enlarges one — and written out as
// the kind asked for. Everything a drawing took is given back when it is
// done, made or not: on a phone the picture read into memory, in a browser
// the canvas and the addresses made for what was drawn.

/** A picture as the library holds it once it is drawn. `F` is the library's own name for a kind of picture. */
export type Drawn<F> = {
  width: number;
  height: number;
  /** Written out; `base64` is the picture itself, `uri` where the library also put it. */
  saveAsync(options: { base64: boolean; compress: number; format: F }): Promise<{ uri: string; base64?: string }>;
  release(): void;
};

/** A picture being worked on. */
export type Drawing<F> = {
  /** A ground of one colour under the picture, the size given. Only a browser's library has it. */
  extent?: (options: { originX: number; originY: number; width: number; height: number; backgroundColor: string }) => unknown;
  renderAsync(): Promise<Drawn<F>>;
  release(): void;
};

export type Library<F> = {
  /** Begin on the picture at `uri`, read no wider and no taller than asked. */
  manipulate(uri: string, options: { maxWidth: number; maxHeight: number }): Drawing<F>;
  /** The library's own name for each kind it is asked to write ('webp', 'jpeg'); a kind it has no name for is not written. */
  formats: { readonly [kind: string]: F };
  /**
   * A browser: what a picture lets show through is written black in a JPEG
   * there, so white is put under it first (V1 does the same); and what the
   * library writes is kept at an address of its own, which is given back.
   */
  web: boolean;
  /** Give back an address a browser made (URL.revokeObjectURL). */
  forget(uri: string): void;
};

const WHITE = '#ffffff';

/**
 * The drawing the shared steps are handed for the picture at `uri`:
 * `(px, quality, kind)` answers with the picture written out as that kind,
 * its longer side `px` dots at most — or with null where the phone does not
 * write the kind. A picture that cannot be read is thrown.
 */
export function drawWith<F>(library: Library<F>, uri: string) {
  return async (px: number, quality: number, kind: string): Promise<string | null> => {
    // A kind the library has no name for: nothing is read for it.
    if (!Object.hasOwn(library.formats, kind)) return null;
    const format = library.formats[kind];
    const drawing = library.manipulate(uri, { maxWidth: px, maxHeight: px });
    let drawn: Drawn<F> | null = null;
    try {
      drawn = await drawing.renderAsync();
      if (library.web && kind === 'jpeg' && drawing.extent) {
        const { width, height } = drawn;
        drawn.release();
        drawn = null;
        drawing.extent({ originX: 0, originY: 0, width, height, backgroundColor: WHITE });
        drawn = await drawing.renderAsync();
      }
      let saved: { uri: string; base64?: string };
      try {
        saved = await drawn.saveAsync({ base64: true, compress: quality, format });
      } catch {
        // The phone — a browser, mostly — does not write this kind.
        return null;
      }
      if (library.web && typeof saved.uri === 'string' && saved.uri.startsWith('blob:')) library.forget(saved.uri);
      return typeof saved.base64 === 'string' && saved.base64 ? `data:image/${kind};base64,${saved.base64}` : null;
    } finally {
      drawn?.release();
      drawing.release();
    }
  };
}
