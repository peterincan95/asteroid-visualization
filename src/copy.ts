import type { LegendGroupId } from "./colors";
import type { FilterId } from "./filters";
import type { SpeedUnit } from "./time";

/**
 * Every string the app shows.
 */
export const COPY = {
  title: "Orbit Explorer",
  loading: "Loading orbits…",
  loadFailed: "The orbit data couldn't be loaded. Try refreshing the page.",
  errors: {
    noWebGl: "This browser doesn't support WebGL 2, which Orbit Explorer needs to draw the solar system.",
    noFloatRendering:
      "This device's graphics can't render the glow Orbit Explorer uses. Try another browser or device.",
  },
  player: {
    label: "Playback Controls",
    play: "Play",
    pause: "Pause",
    slower: "Slower",
    faster: "Faster",
    reset: "Reset Animation",
    speedLabel: "Playback Speed",
  },
  /** Speed units, as shown in the readout: count, unit, then "per second". */
  speedUnits: {
    day: ["day", "days"],
    week: ["week", "weeks"],
    month: ["month", "months"],
    year: ["year", "years"],
  } satisfies Record<SpeedUnit, [string, string]>,
  perSecond: "/s",
  effectsToggle: "Screen Effects",
  colorToggle: "Color by Velocity",
  filters: {
    title: "Filters",
    reset: "Reset",
    minimum: "minimum",
    maximum: "maximum",
    names: { a: "Semimajor Axis", diameter: "Diameter", e: "Eccentricity" } satisfies Record<FilterId, string>,
    units: { a: "AU", diameter: "km", e: "" } satisfies Record<FilterId, string>,
  },
  /** After the number of objects shown, top left. */
  objectCount: "Objects",
  info: {
    label: "Object Info",
    close: "Unpin",
    planet: "Planet",
    labels: {
      category: "Category",
      diameter: "Diameter",
      distance: "Distance from Sun",
      velocity: "Velocity",
      period: "Period",
    },
    units: { m: "m", km: "km", au: "AU", kms: "km/s", years: "yr", days: "days" },
  },
  legend: {
    velocity: {
      title: "Orbital Velocity",
      unit: "km/s",
    },
    groups: {
      title: "Asteroid Groups",
      names: {
        inner: "Inner Solar System",
        mainBelt: "Main Belt",
        hilda: "Hildas",
        trojan: "Jupiter Trojans",
        outer: "Outer Solar System",
      } satisfies Record<LegendGroupId, string>,
    },
  },
};
