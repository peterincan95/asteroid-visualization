import { sameObject, type PickedObject } from "./renderer";

// A press that moves less than this (CSS pixels) is a click, not a pan.
const CLICK_SLOP = 5;
// While the pointer rests, bodies move under it as time runs, so the hover is checked
// again this often (ms), even without pointer movement.
const RECHECK_MS = 120;

/**
 * Finds the body under the pointer on the plot. Hovering reports the body under a mouse;
 * a click (a press without a drag) reports the body clicked, or null for empty space.
 */
export class ObjectPicker {
  private pointer: { x: number; y: number } | null = null;
  private press: { id: number; x: number; y: number } | null = null;
  private hovered: PickedObject | null = null;
  private frame = 0;
  private moved = false;
  private lastCheck = 0;

  constructor(
    private plot: HTMLCanvasElement,
    /** The body at a point on the plot (CSS pixels from its top left). */
    private pick: (x: number, y: number) => PickedObject | null,
    /** Whether a point (client coordinates) is over a UI panel, so nothing is picked. */
    private isOverPanel: (clientX: number, clientY: number) => boolean,
    private onHover: (object: PickedObject | null) => void,
    private onClick: (object: PickedObject | null) => void,
  ) {
    plot.addEventListener("pointermove", this.onMove);
    plot.addEventListener("pointerleave", this.onLeave);
    plot.addEventListener("pointerdown", this.onDown);
    plot.addEventListener("pointerup", this.onUp);
    plot.addEventListener("pointercancel", this.onCancel);
  }

  destroy() {
    cancelAnimationFrame(this.frame);
    this.plot.removeEventListener("pointermove", this.onMove);
    this.plot.removeEventListener("pointerleave", this.onLeave);
    this.plot.removeEventListener("pointerdown", this.onDown);
    this.plot.removeEventListener("pointerup", this.onUp);
    this.plot.removeEventListener("pointercancel", this.onCancel);
  }

  private at(clientX: number, clientY: number) {
    const box = this.plot.getBoundingClientRect();
    return this.pick(clientX - box.left, clientY - box.top);
  }

  private setHovered(object: PickedObject | null) {
    // A hovered body takes a pointer cursor, unless a drag is under way.
    if (object) this.plot.style.cursor = "pointer";
    else if (this.plot.style.cursor === "pointer") this.plot.style.cursor = "";
    if (sameObject(object, this.hovered)) return;
    this.hovered = object;
    this.onHover(object);
  }

  /** Checks the hover each frame the pointer moved, and every RECHECK_MS while it rests. */
  private loop = (now: number) => {
    this.frame = 0;
    if (!this.pointer) return;
    if (!this.press && (this.moved || now - this.lastCheck >= RECHECK_MS)) {
      this.moved = false;
      this.lastCheck = now;
      const { x, y } = this.pointer;
      // Over a panel, the hover holds: the info panel can be read and used without it
      // vanishing, and a hidden panel's spot can't pick what's behind it and flicker.
      if (!this.isOverPanel(x, y)) this.setHovered(this.at(x, y));
    }
    this.frame = requestAnimationFrame(this.loop);
  };

  private onMove = (event: PointerEvent) => {
    if (event.pointerType !== "mouse") return;
    this.pointer = { x: event.clientX, y: event.clientY };
    this.moved = true;
    if (!this.frame) this.frame = requestAnimationFrame(this.loop);
  };

  private onLeave = () => {
    this.pointer = null;
    this.setHovered(null);
  };

  private onDown = (event: PointerEvent) => {
    if (event.button !== 0) return;
    this.press = { id: event.pointerId, x: event.clientX, y: event.clientY };
  };

  private onUp = (event: PointerEvent) => {
    const { press } = this;
    this.press = null;
    if (!press || press.id !== event.pointerId) return;
    if (Math.hypot(event.clientX - press.x, event.clientY - press.y) > CLICK_SLOP) return;
    if (this.isOverPanel(event.clientX, event.clientY)) return;
    this.onClick(this.at(event.clientX, event.clientY));
  };

  private onCancel = () => {
    this.press = null;
  };
}
