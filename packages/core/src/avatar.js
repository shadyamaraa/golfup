// A member's picture (users/{id}/avatar), as V1 keeps it: a small square
// JPEG written into the record as a data address (V1's fileToAvatarDataURL,
// 256 px), or an address on the web. V1 also keeps an emoji or a letter
// there, which is no picture: the initials stand in for it.
//
// Anyone can write users/, so a picture is read soundly: an image data
// address of a JPEG, PNG or WebP no larger than the app ever writes one,
// with nothing but base64 after its comma; or an https address. Anything
// else is no picture.

/** The longest picture read, in characters: a 256 px JPEG is some 30 000. */
export const MOST_AVATAR = 200_000;
/** The size the app writes a picture at, square, in dots. */
export const AVATAR_PX = 256;

const DATA = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

/** The member's picture as a source to draw, or '' for none. */
export function avatarOf(v) {
  if (typeof v !== 'string' || v.length > MOST_AVATAR) return '';
  if (DATA.test(v)) return v;
  if (v.length <= 2000 && /^https:\/\/[^\s"'<>]+$/i.test(v)) return v;
  return '';
}

/** The square a picture of `width` × `height` is cut to: its middle, as wide as its narrower side. */
export function squareCrop(width, height) {
  const side = Math.max(1, Math.floor(Math.min(width, height)));
  return { originX: Math.floor((width - side) / 2), originY: Math.floor((height - side) / 2), width: side, height: side };
}
