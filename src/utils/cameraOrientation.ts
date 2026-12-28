// Camera orientation normalization.
//
// Phone camera sensors are landscape-native. Browsers/WebViews do not
// reliably swap width/height when the phone is held portrait: a request for
// portrait dimensions (ideal 1080x1920) commonly returns a landscape frame
// (e.g. 1440x1080) because those are the sensor's supported sizes, and
// `ideal` constraints never force a swap. The preview then looks landscape
// and the captured photo is landscape/sideways.
//
// So the app never trusts the returned frame orientation: it compares the
// actual frame size with the orientation the user chose and rotates the
// preview (CSS) and the captured image (canvas) by 90 degrees when they
// disagree. A manual rotate button adds an offset for devices whose frame
// content is rotated the other way.

export type CaptureOrientation = 'portrait' | 'landscape';
export type Rotation = 0 | 90 | 180 | 270;

export function normalizeRotation(degrees: number): Rotation {
  const normalized = ((Math.round(degrees) % 360) + 360) % 360;
  if (normalized === 90 || normalized === 180 || normalized === 270) return normalized;
  return 0;
}

/**
 * Rotation (clockwise degrees) needed so a frame of frameWidth x frameHeight
 * is presented/captured in the desired orientation. Rear-camera raw frames
 * held portrait need +90 (same correction as EXIF orientation 6).
 */
export function autoRotation(
  frameWidth: number,
  frameHeight: number,
  desired: CaptureOrientation
): Rotation {
  if (!frameWidth || !frameHeight || frameWidth === frameHeight) return 0;
  const frameIsPortrait = frameHeight > frameWidth;
  const desiredIsPortrait = desired === 'portrait';
  return frameIsPortrait === desiredIsPortrait ? 0 : 90;
}

export function rotatedSize(
  width: number,
  height: number,
  rotation: Rotation
): { width: number; height: number } {
  return rotation === 90 || rotation === 270
    ? { width: height, height: width }
    : { width, height };
}

export function orientationOf(width: number, height: number): CaptureOrientation {
  return height >= width ? 'portrait' : 'landscape';
}

/**
 * Inline style for the <video> preview inside a container of the given
 * aspect ratio (width / height). For 90/270 the element is sized with the
 * container's dimensions swapped, centered, then rotated, so the rotated
 * preview exactly fills the portrait/landscape frame instead of being
 * cropped by object-cover.
 */
export function previewVideoStyle(
  rotation: Rotation,
  containerAspect: number
): { width: string; height: string; transform: string } {
  if (rotation === 90 || rotation === 270) {
    return {
      width: `${(100 / containerAspect).toFixed(3)}%`,
      height: `${(100 * containerAspect).toFixed(3)}%`,
      transform: `translate(-50%, -50%) rotate(${rotation}deg)`,
    };
  }
  return {
    width: '100%',
    height: '100%',
    transform: `translate(-50%, -50%) rotate(${rotation}deg)`,
  };
}
