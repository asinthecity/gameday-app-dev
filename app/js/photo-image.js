// Turns a picked club or team logo into a small picture, kept whole (browser only).
// Works on the phone, so a big logo file is stored small. (Player photos use cropPhoto below.)

import { PHOTO_QUALITY, PHOTO_SIZE, fitInside } from "./photo-rules.js";

/**
 * Finishes with a data address, or throws if the file cannot be read as a picture.
 * GDA-221: a logo is NOT cropped. It is scaled down (never up) to fit inside the same square as a photo,
 * keeping its shape, with no background added. A JPEG stays a JPEG; anything else (PNG, which may have
 * see-through parts) is stored as PNG so the see-through parts stay see-through.
 */
export async function shrinkPhoto(file) {
  // imageOrientation "from-image" makes an upright picture of a sideways-stored iPhone photo.
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const { width, height } = fitInside(bitmap.width, bitmap.height, PHOTO_SIZE);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    canvas.getContext("2d").drawImage(bitmap, 0, 0, width, height);
    return file.type === "image/jpeg" ? canvas.toDataURL("image/jpeg", PHOTO_QUALITY) : canvas.toDataURL("image/png");
  } finally {
    bitmap.close();
  }
}

// ---- Move and zoom (GDA-119): player photos only. Logos keep shrinkPhoto above. ----

/** Reads a picked file as an upright picture, or throws if it cannot be read as one. */
export function loadPhotoBitmap(file) {
  // "from-image" turns a sideways-stored iPhone photo upright, as shrinkPhoto does.
  return createImageBitmap(file, { imageOrientation: "from-image" });
}

/** A copy of the picture to show on the crop screen: at most 2048 px, so a huge photo cannot overload a phone. */
export function previewCanvas(bitmap) {
  const shrink = Math.min(1, 2048 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * shrink);
  canvas.height = Math.round(bitmap.height * shrink);
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/** The chosen square of the picture (x, y, side in its own pixels) as a small JPEG data address. */
export function cropPhoto(bitmap, { x, y, side }) {
  const canvas = document.createElement("canvas");
  canvas.width = PHOTO_SIZE;
  canvas.height = PHOTO_SIZE;
  canvas.getContext("2d").drawImage(bitmap, x, y, side, side, 0, 0, PHOTO_SIZE, PHOTO_SIZE);
  return canvas.toDataURL("image/jpeg", PHOTO_QUALITY);
}
