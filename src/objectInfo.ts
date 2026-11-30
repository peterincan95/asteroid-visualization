import { COPY } from "./copy";
import { FLOATS_PER_ORBIT, type OrbitData } from "./data";
import { PLANETS } from "./planets";
import type { PickedObject } from "./renderer";
import { AU_PER_DAY_KMS } from "./velocity";

/** What the info panel shows about a body, right now. */
export interface ObjectInfo {
  /** Its name, or for an unnamed asteroid its designation. */
  title: string;
  /** Asteroid family, or planet. */
  category: string;
  diameterKm: number;
  distanceAu: number;
  speedKms: number;
  periodDays: number;
}

/** Distance from the Sun (AU) and speed (km/s) at day t, from the orbit's Kepler solve. */
function orbitState(orbits: Float32Array, index: number, t: number) {
  const o = index * FLOATS_PER_ORBIT;
  const [a, e, m0, n, epoch] = [4, 5, 6, 7, 8].map((k) => orbits[o + k]!) as [number, number, number, number, number];
  const tau = Math.PI * 2;
  const M = (((m0 + n * (t - epoch)) % tau) + tau) % tau;
  let E = e < 0.8 ? M + e * Math.sin(M) : Math.PI;
  for (let step = 0; step < 12; step += 1) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  const r = a * (1 - e * Math.cos(E));
  // Vis-viva, with GM = n^2 a^3.
  const speed = n * Math.sqrt(Math.max((2 * a ** 3) / r - a * a, 0)) * AU_PER_DAY_KMS;
  return { r, speed, period: tau / n };
}

/** An unnamed asteroid's designation as written: numbered ones in parentheses. */
const formatDesignation = (designation: string) => (/^\d+$/.test(designation) ? `(${designation})` : designation);

/**
 * A body's info at day `days`. `bodies` holds the planets' orbits (see planets.ts), which
 * have their own elements; asteroids come from `data`.
 */
export function describeObject(object: PickedObject, data: OrbitData, bodies: Float32Array, days: number): ObjectInfo {
  if (object.kind === "planet") {
    const planet = PLANETS[object.index]!;
    const { r, speed, period } = orbitState(bodies, object.index, days);
    return {
      title: planet.name,
      category: COPY.info.planet,
      diameterKm: planet.diameterKm,
      distanceAu: r,
      speedKms: speed,
      periodDays: period,
    };
  }
  const { orbits, meta, family } = data;
  const { r, speed, period } = orbitState(orbits, object.index, days);
  const name = meta.names[object.index];
  const designation = meta.designations[object.index];
  const category = meta.families[family[object.index]!] ?? "";
  return {
    title: name || (designation ? formatDesignation(designation) : category),
    category,
    diameterKm: 10 ** orbits[object.index * FLOATS_PER_ORBIT + 9]!,
    distanceAu: r,
    speedKms: speed,
    periodDays: period,
  };
}

const DAYS_PER_YEAR = 365.25;

/** A number with about three significant figures, grouped by thousands. */
function figures(value: number) {
  if (value >= 100) return Math.round(value).toLocaleString();
  if (value >= 10) return value.toFixed(1);
  return value.toFixed(2);
}

/** Each info value with its unit, for display. */
export function formatInfo(info: ObjectInfo) {
  const { units } = COPY.info;
  const years = info.periodDays / DAYS_PER_YEAR;
  // Bodies under a kilometer across are given in meters.
  const diameter =
    info.diameterKm < 1
      ? `${Math.round(info.diameterKm * 1000).toLocaleString()} ${units.m}`
      : `${figures(info.diameterKm)} ${units.km}`;
  return {
    diameter,
    distance: `${figures(info.distanceAu)} ${units.au}`,
    velocity: `${figures(info.speedKms)} ${units.kms}`,
    period: years >= 1 ? `${figures(years)} ${units.years}` : `${Math.round(info.periodDays)} ${units.days}`,
  };
}
