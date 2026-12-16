// The results' picture (src/play/results-picture) made an image by the phone
// and handed to its share sheet: Facebook, Instagram, Messenger, Viber, the
// photo library. The image is a file in the app's own temporary place, which
// the phone clears; nothing is sent anywhere but where the member chooses.
//
// A browser makes no picture here: its twin, results-picture-run.web.ts, says
// so, and the screen shares the words and the link there as it did before.
import type { ComponentRef, RefObject } from 'react';
import type { View } from 'react-native';
import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';

/** A phone makes the picture and shares it. */
export const PICTURE_HERE = true;

/**
 * An image of the view as it stands, a PNG of the view's own size in pixels
 * — the picture is laid out 1080 of them wide on every phone — then the
 * share sheet with it. Rejects where the phone could not make the image, and
 * where it has nothing to share with.
 */
export async function sharePicture(view: RefObject<ComponentRef<typeof View> | null>, title: string): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) throw new Error('sharing is not available');
  // No size is asked for: a size means points on an iPhone and pixels on Android, and the view's own is the same on both.
  const made = await captureRef(view, { format: 'png', quality: 1, result: 'tmpfile' });
  // Android answers with an address, an iPhone with the bare path of the file.
  const url = made.startsWith('file://') ? made : `file://${made}`;
  await Sharing.shareAsync(url, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: title });
}
