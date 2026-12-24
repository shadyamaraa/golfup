// The member's own picture (users/{id}/avatar, the place V1 keeps it): chosen
// from the pictures on the phone, cut to the middle square and written as a
// 256 px JPEG straight into the record, as V1's own does
// (src/app.js: fileToAvatarDataURL). Every member's screen and V1's read it
// from there.
//
// A save is REAL the moment it is sent: it changes the member's record for
// every screen and for V1. Tests and the browser harness put stand-ins in
// this file's place.
import { Platform } from 'react-native';
import { ref, update } from 'firebase/database';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { launchImageLibraryAsync } from 'expo-image-picker';
import { AVATAR_PX, avatarOf, squareCrop } from '@ubgolf/core/avatar';
import { isAddress } from '@ubgolf/core/member-coaching';
import { db } from './firebase';

const web = Platform.OS === 'web';

/** What a choosing came to: nothing chosen; the picture to keep; or none that can be read. */
export type PickedAvatar = { kind: 'none' } | { kind: 'picked'; avatar: string } | { kind: 'failed' };

/**
 * Let the member choose one picture and make their picture of it. Never a
 * refusal to catch. Nothing is sent: saveAvatar keeps it.
 */
export async function pickAvatar(): Promise<PickedAvatar> {
  let uri: string;
  try {
    const out = await launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 1 });
    const asset = out.canceled ? undefined : out.assets[0];
    if (!asset) return { kind: 'none' };
    uri = asset.uri;
  } catch {
    return { kind: 'failed' };
  }
  const made: { release(): void }[] = [];
  try {
    const whole = await ImageManipulator.manipulate(uri).renderAsync();
    made.push(whole);
    const cut = ImageManipulator.manipulate(whole)
      .crop(squareCrop(whole.width, whole.height))
      .resize({ width: AVATAR_PX, height: AVATAR_PX });
    // A browser writes what a picture lets show through black in a JPEG: white goes under it.
    if (web) cut.extent({ originX: 0, originY: 0, width: AVATAR_PX, height: AVATAR_PX, backgroundColor: '#ffffff' });
    const square = await cut.renderAsync();
    made.push(square);
    const saved = await square.saveAsync({ base64: true, compress: 0.85, format: SaveFormat.JPEG });
    const avatar = avatarOf(`data:image/jpeg;base64,${saved.base64 ?? ''}`);
    return avatar ? { kind: 'picked', avatar } : { kind: 'failed' };
  } catch {
    return { kind: 'failed' };
  } finally {
    for (const m of made) { try { m.release(); } catch { /* already given back */ } }
    if (web && uri.startsWith('blob:')) URL.revokeObjectURL(uri);
  }
}

/** Keep the member's picture, or take it off (''). Only a picture the app reads as one is written. */
export function saveAvatar(memberId: string, avatar: string): Promise<void> {
  if (!isAddress(memberId)) return Promise.reject(new Error('no such member'));
  if (avatar !== '' && avatarOf(avatar) !== avatar) return Promise.reject(new Error('not a picture'));
  return update(ref(db, `users/${memberId}`), { avatar });
}
