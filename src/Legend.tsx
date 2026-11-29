import type { CSSProperties, Ref } from "react";
import { LEGEND_GROUPS } from "./colors";
import { COPY } from "./copy";
import type { ColorMode } from "./renderer";
import { LEGEND_TICKS_KMS, legendStops, speedShare } from "./velocity";

interface Props {
  mode: ColorMode;
  /** Whether the legend is painted into the plot, leaving the HTML invisible on top. */
  isPainted: boolean;
  ref?: Ref<HTMLElement>;
}

const GRADIENT = `linear-gradient(90deg, ${legendStops()
  .map(({ offset, color }) => `${color} ${(offset * 100).toFixed(1)}%`)
  .join(", ")})`;

/** Velocity coloring: a bar from slow, dull red to fast, blue-white. */
function VelocityKey() {
  const last = LEGEND_TICKS_KMS.length - 1;
  return (
    <>
      <div className="legend-bar" style={{ background: GRADIENT }} aria-hidden="true" />
      <div className="legend-ticks">
        {LEGEND_TICKS_KMS.map((kms, index) => (
          <span
            key={kms}
            className={`legend-tick ${index === 0 ? "is-first" : index === last ? "is-last" : ""}`}
            style={{ "--at": `${(speedShare(kms) * 100).toFixed(2)}%` } as CSSProperties}
            data-share={speedShare(kms)}
          >
            {index === last ? `${kms} ${COPY.legend.velocity.unit}` : kms}
          </span>
        ))}
      </div>
    </>
  );
}

/** Family coloring: a swatch for each group's color. */
function GroupKey() {
  return (
    <ul className="legend-groups">
      {LEGEND_GROUPS.map(({ id, color }) => (
        <li key={id} className="legend-group">
          <span className="legend-swatch" style={{ background: color }} aria-hidden="true" />
          <span className="legend-label">{COPY.legend.groups.names[id]}</span>
        </li>
      ))}
    </ul>
  );
}

/** The key to how asteroids are colored, switching with the color mode. */
export function Legend({ mode, isPainted, ref }: Props) {
  const title = mode === "velocity" ? COPY.legend.velocity.title : COPY.legend.groups.title;
  return (
    <section ref={ref} className={`legend ${isPainted ? "is-painted" : ""}`} aria-label={title}>
      <div className="legend-title">{title}</div>
      {mode === "velocity" ? <VelocityKey /> : <GroupKey />}
    </section>
  );
}
