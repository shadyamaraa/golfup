// In a browser the results' picture is not made: the library that makes an
// image of a view on a phone needs another one for a browser, which the app
// does not carry. The screen shares the words and the link there, as it did
// before the picture (src/play/use-picture.tsx). The phone's file is
// results-picture-run.ts.
import type { ComponentRef, RefObject } from 'react';
import type { View } from 'react-native';

/** A browser makes no picture. */
export const PICTURE_HERE = false;

export async function sharePicture(_view: RefObject<ComponentRef<typeof View> | null>, _title: string): Promise<void> {
  throw new Error('a browser makes no picture');
}
