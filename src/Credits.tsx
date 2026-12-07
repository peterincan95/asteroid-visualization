import type { Ref } from "react";
import { COPY } from "./copy";

interface Props {
  /** Whether the credits are painted into the plot, leaving the HTML invisible on top. */
  isPainted: boolean;
  ref?: Ref<HTMLElement>;
}

/** Where the data and the design come from, bottom right. */
export function Credits({ isPainted, ref }: Props) {
  const { credits } = COPY;
  return (
    <footer ref={ref} className={`credits ${isPainted ? "is-painted" : ""}`} aria-label={credits.label}>
      <p className="credits-line">
        <span className="credits-text">{credits.author}</span>
      </p>
      {credits.lines.map((line) => (
        <p key={line.href} className="credits-line">
          {line.before && <span className="credits-text">{line.before}</span>}
          <a className="credits-link" href={line.href} target="_blank" rel="noopener noreferrer">
            {line.link}
          </a>
          {line.after && <span className="credits-text">{line.after}</span>}
        </p>
      ))}
    </footer>
  );
}
