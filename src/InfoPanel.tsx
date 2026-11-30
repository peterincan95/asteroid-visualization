import type { Ref } from "react";
import { COPY } from "./copy";
import { formatInfo, type ObjectInfo } from "./objectInfo";

interface Props {
  /** The body to describe, or null to hide the panel. */
  info: ObjectInfo | null;
  /** Whether the body was clicked, so the panel stays until closed. */
  isPinned: boolean;
  onClose: () => void;
  /** Whether the panel is painted into the plot, leaving the HTML invisible on top. */
  isPainted: boolean;
  ref?: Ref<HTMLElement>;
}

/** Facts about the hovered or picked body. */
export function InfoPanel({ info, isPinned, onClose, isPainted, ref }: Props) {
  const values = info ? formatInfo(info) : null;
  const { labels } = COPY.info;
  const rows: [string, string][] =
    info && values
      ? [
          [labels.category, info.category],
          [labels.diameter, values.diameter],
          [labels.distance, values.distance],
          [labels.velocity, values.velocity],
          [labels.period, values.period],
        ]
      : [];
  return (
    <section
      ref={ref}
      className={`info ${info ? "" : "is-empty"} ${isPainted ? "is-painted" : ""}`}
      aria-label={COPY.info.label}
      aria-hidden={info ? undefined : true}
    >
      {info && (
        <>
          <div className="info-header">
            <h2 className="info-title">{info.title}</h2>
            {isPinned && (
              <button type="button" className="info-close" aria-label={COPY.info.close} onClick={onClose}>
                <svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true">
                  <path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" strokeWidth="1.4" fill="none" />
                </svg>
              </button>
            )}
          </div>
          <dl className="info-rows">
            {rows.map(([label, value]) => (
              <div key={label} className="info-row">
                <dt className="info-label">{label}</dt>
                <dd className="info-value">{value}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
    </section>
  );
}
