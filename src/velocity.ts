// Velocity coloring: how an asteroid's current speed becomes a color and brightness.
// Shared by the renderer's shader (as constants) and the legend (as a JS mirror).

// Speeds (km/s) from slow to fast, on a log scale, run through blackbody temperatures
// (kelvin), from a dull red glow to blue-white. The speed's share of the range is raised
// to these powers for temperature and brightness, so the crowded middle (the main belt)
// stays warm and moderate and only the fastest burn white-blue. Slow bodies dim down to
// SLOW_BRIGHTNESS of full.
export const VELOCITY_RANGE_KMS: [number, number] = [3, 45];
export const TEMPERATURE_RANGE_K: [number, number] = [1000, 20000];
export const TEMPERATURE_CURVE = 3;
export const BRIGHTNESS_CURVE = 3;
export const SLOW_BRIGHTNESS = 0.25;
// One AU per day, in km/s.
export const AU_PER_DAY_KMS = 149597870.7 / 86400;

/** Where a speed falls in VELOCITY_RANGE_KMS, from 0 to 1 on a log scale. */
export function speedShare(kms: number) {
  const [low, high] = VELOCITY_RANGE_KMS;
  return Math.min(Math.max(Math.log(kms / low) / Math.log(high / low), 0), 1);
}

/** The speed at a share of VELOCITY_RANGE_KMS; the inverse of speedShare. */
export function speedAtShare(share: number) {
  const [low, high] = VELOCITY_RANGE_KMS;
  return low * (high / low) ** share;
}

/**
 * The color of a blackbody at some temperature, brightest channel at 1, as 0–1 channels.
 * After Tanner Helland's fit to blackbody data; mirrors blackbody() in the shader.
 */
export function blackbody(kelvin: number): [number, number, number] {
  const t = kelvin / 100;
  let r: number;
  let g: number;
  let b: number;
  if (t <= 66) {
    r = 255;
    g = 99.4708025861 * Math.log(t) - 161.1195681661;
    b = t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  } else {
    r = 329.698727446 * (t - 60) ** -0.1332047592;
    g = 288.1221695283 * (t - 60) ** -0.0755148492;
    b = 255;
  }
  const rgb = [r, g, b].map((channel) => Math.min(Math.max(channel / 255, 0), 1)) as [number, number, number];
  const peak = Math.max(...rgb);
  return rgb.map((channel) => channel / peak) as [number, number, number];
}

/** A speed share's blackbody color and brightness (0–1), as the shader draws it. */
export function velocityAppearance(share: number) {
  const [cold, hot] = TEMPERATURE_RANGE_K;
  const kelvin = cold * (hot / cold) ** (share ** TEMPERATURE_CURVE);
  const brightness = SLOW_BRIGHTNESS + (1 - SLOW_BRIGHTNESS) * share ** BRIGHTNESS_CURVE;
  return { rgb: blackbody(kelvin), brightness };
}

/** Speeds (km/s) labelled on the legend, ends of the range included. */
export const LEGEND_TICKS_KMS = [3, 10, 20, 45];

/**
 * Color stops for the legend's bar, from slow to fast: each speed's color, shaded by its
 * brightness (never fully black, so the slow end still reads as dull red).
 */
export function legendStops(count = 12) {
  return Array.from({ length: count }, (_, index) => {
    const share = index / (count - 1);
    const { rgb, brightness } = velocityAppearance(share);
    const shade = 0.35 + 0.65 * brightness;
    const [r, g, b] = rgb.map((channel) => Math.round(channel * shade * 255));
    return { offset: share, color: `rgb(${r} ${g} ${b})` };
  });
}
