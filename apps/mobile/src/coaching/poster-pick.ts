// The picture a coach chooses for a program's poster (16d · Сургалт нэмэх,
// Засах): chosen from the pictures on the phone — the phone's own list of
// them, which asks for no leave to read the rest — and made into what a
// program keeps of it, the poster and its small picture, by V1's steps
// (@ubgolf/core/program-form: posterPictures) with the phone's own means of
// drawing (poster-draw.ts).
//
// Nothing is sent anywhere here: what is made is handed to the form, and
// kept only when the form is saved. The picture chosen and each try at
// writing it out are files in the app's own temporary place on a phone,
// which the phone clears; a browser's are given back as soon as they are
// done with.
import { Platform } from 'react-native';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { launchImageLibraryAsync } from 'expo-image-picker';
import { posterPictures } from '@ubgolf/core/program-form';
import { drawWith, type Library } from './poster-draw';

const web = Platform.OS === 'web';

const library: Library<SaveFormat> = {
  manipulate: (uri, options) => ImageManipulator.manipulate(uri, options),
  formats: { webp: SaveFormat.WEBP, jpeg: SaveFormat.JPEG },
  web,
  forget: uri => URL.revokeObjectURL(uri),
};

/**
 * A browser's box for choosing a file may never say that it was closed with
 * nothing chosen: there, the asking can be begun again while an earlier one
 * has not answered. A phone's list always answers.
 */
export const MAY_NOT_ANSWER = web;

/** What a choosing came to: nothing chosen; the two pictures; or why none could be made — too large however it is written, or none that can be read. */
export type Picked = { kind: 'none' } | { kind: 'picked'; whole: string; small: string } | { kind: 'failed'; why: 'big' | 'bad' };

/**
 * Let the coach choose one picture, and make the poster and its small
 * picture of it. `onChosen` is told once a picture is chosen and before
 * anything is made of it: from then on an answer is on its way. Never a
 * refusal to catch.
 */
export async function pickPoster(onChosen: () => void): Promise<Picked> {
  let uri: string;
  try {
    const out = await launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    const asset = out.canceled ? undefined : out.assets[0];
    if (!asset) return { kind: 'none' };
    uri = asset.uri;
  } catch {
    // What was chosen is no picture — a browser lets any file be chosen — or the list could not be opened.
    return { kind: 'failed', why: 'bad' };
  }
  onChosen();
  try {
    const out = await posterPictures(drawWith(library, uri));
    return out.ok ? { kind: 'picked', whole: out.whole, small: out.small } : { kind: 'failed', why: out.why };
  } catch {
    // It could not be read as a picture.
    return { kind: 'failed', why: 'bad' };
  } finally {
    // A browser keeps what was chosen at an address of its own until that is given back.
    if (web && uri.startsWith('blob:')) URL.revokeObjectURL(uri);
  }
}
