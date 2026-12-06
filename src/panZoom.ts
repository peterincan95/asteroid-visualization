import { MAX_ZOOM, PLOT_FILL, type Camera } from "./renderer";

export const HOME: Camera = { zoom: 1, x: 0, y: 0 };
// The camera's center stays within this distance of the Sun, in plot units (edge = 1).
// At the home zoom it can still move HOME_CENTER_DISTANCE, so a drag pans from the start
// and shows that the plot can be moved. The limit opens up gradually from there, reaching
// MAX_CENTER_DISTANCE at FULL_PAN_ZOOM, so zooming out glides back toward the Sun.
const HOME_CENTER_DISTANCE = 0.35;
const MAX_CENTER_DISTANCE = 1.1;
const FULL_PAN_ZOOM = 1.5;
// Zoom change (natural log) per pixel of wheel movement. Trackpad pinches report far smaller steps.
const WHEEL_SPEED = 0.002;
const PINCH_WHEEL_SPEED = 0.012;
const LINE_HEIGHT_PIXELS = 16;
// Wheel zooms ease toward their target with this time constant (seconds): about 95% of the
// way there after three of them.
const ZOOM_EASE_SECONDS = 0.09;
// After a drag, the plot coasts on, its speed falling by e with each of these (seconds).
// It travels about the release speed times this.
const COAST_SECONDS = 0.15;
// The release speed is measured over the drag's last stretch (ms); a pointer that rested
// longer than RELEASE_REST_MS before letting go doesn't coast.
const VELOCITY_WINDOW_MS = 90;
const RELEASE_REST_MS = 60;
// Coasting stops below this speed (CSS pixels per second).
const STOP_SPEED = 12;
// Longest step simulated in one frame (seconds), so a stalled tab doesn't lurch.
const MAX_FRAME_SECONDS = 0.05;
const LOG_HOME = Math.log(HOME.zoom);
const LOG_MAX = Math.log(MAX_ZOOM);

interface Point {
  x: number;
  y: number;
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Wheel, drag and pinch control of the plot's camera, eased and with momentum. */
export class PanZoom {
  camera = HOME;
  private pointers = new Map<number, Point>();
  /** Where the wheel is taking the zoom (natural log). */
  private zoomTarget = LOG_HOME;
  /** The point the eased zoom holds still: where it is on screen, and the plot position there. */
  private anchor: { screen: Point; plot: Point } | null = null;
  /** Coasting speed after a drag, CSS pixels per second. */
  private velocity: Point = { x: 0, y: 0 };
  /** Recent positions of a one-finger drag, for its release speed. */
  private samples: (Point & { time: number })[] = [];
  private frame = 0;
  private lastFrame = 0;

  constructor(
    private element: HTMLElement,
    private onChange: (camera: Camera) => void,
  ) {
    element.addEventListener("wheel", this.onWheel, { passive: false });
    element.addEventListener("pointerdown", this.onPointerDown);
    element.addEventListener("pointermove", this.onPointerMove);
    element.addEventListener("pointerup", this.onPointerEnd);
    element.addEventListener("pointercancel", this.onPointerEnd);
  }

  destroy() {
    cancelAnimationFrame(this.frame);
    this.element.removeEventListener("wheel", this.onWheel);
    this.element.removeEventListener("pointerdown", this.onPointerDown);
    this.element.removeEventListener("pointermove", this.onPointerMove);
    this.element.removeEventListener("pointerup", this.onPointerEnd);
    this.element.removeEventListener("pointercancel", this.onPointerEnd);
  }

  private pixelsPerUnit(zoom: number) {
    const { width, height } = this.element.getBoundingClientRect();
    return (Math.min(width, height) / 2) * PLOT_FILL * zoom;
  }

  /** The plot position under a point in the element, in CSS pixels. */
  private plotAt(x: number, y: number, camera = this.camera): Point {
    const { width, height } = this.element.getBoundingClientRect();
    const scale = this.pixelsPerUnit(camera.zoom);
    return { x: camera.x + (x - width / 2) / scale, y: camera.y - (y - height / 2) / scale };
  }

  /** The camera center at `zoom` that puts plot position `plot` under screen point `screen`. */
  private centerFor(zoom: number, screen: Point, plot: Point): Point {
    const { width, height } = this.element.getBoundingClientRect();
    const scale = this.pixelsPerUnit(zoom);
    return { x: plot.x - (screen.x - width / 2) / scale, y: plot.y + (screen.y - height / 2) / scale };
  }

  /** Moves the camera within its limits. Returns whether the center had to be pulled in. */
  private set(camera: Camera) {
    const zoom = clamp(camera.zoom, HOME.zoom, MAX_ZOOM);
    let { x, y } = camera;
    const opening = clamp((zoom - HOME.zoom) / (FULL_PAN_ZOOM - HOME.zoom), 0, 1);
    const limit = HOME_CENTER_DISTANCE + (MAX_CENTER_DISTANCE - HOME_CENTER_DISTANCE) * opening;
    const distance = Math.hypot(x, y);
    const isClamped = distance > limit;
    if (isClamped) {
      const shrink = distance > 0 ? limit / distance : 0;
      x *= shrink;
      y *= shrink;
    }
    this.camera = { zoom, x, y };
    // The eased zoom keeps whatever is now under its anchor, so pans and limits carry it along.
    if (this.anchor) this.anchor.plot = this.plotAt(this.anchor.screen.x, this.anchor.screen.y);
    this.onChange(this.camera);
    return isClamped;
  }

  private start() {
    if (this.frame) return;
    this.lastFrame = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  /** Eases the zoom toward its target and coasts a released drag, one frame at a time. */
  private tick = (now: number) => {
    this.frame = 0;
    const seconds = clamp((now - this.lastFrame) / 1000, 0, MAX_FRAME_SECONDS);
    this.lastFrame = now;
    let { zoom, x, y } = this.camera;
    let isMoving = false;

    const logZoom = Math.log(zoom);
    const gap = this.zoomTarget - logZoom;
    if (Math.abs(gap) > 1e-4) {
      zoom = Math.exp(logZoom + gap * (1 - Math.exp(-seconds / ZOOM_EASE_SECONDS)));
      isMoving = true;
    } else {
      zoom = Math.exp(this.zoomTarget);
    }
    if (this.anchor) ({ x, y } = this.centerFor(zoom, this.anchor.screen, this.anchor.plot));

    const speed = Math.hypot(this.velocity.x, this.velocity.y);
    const isCoasting = speed > STOP_SPEED && this.pointers.size === 0;
    if (isCoasting) {
      const scale = this.pixelsPerUnit(zoom);
      x -= (this.velocity.x * seconds) / scale;
      y += (this.velocity.y * seconds) / scale;
      const decay = Math.exp(-seconds / COAST_SECONDS);
      this.velocity = { x: this.velocity.x * decay, y: this.velocity.y * decay };
      isMoving = true;
    } else {
      this.velocity = { x: 0, y: 0 };
    }

    // Coasting into the edge of the pan limit stops there rather than sliding along it.
    if (this.set({ zoom, x, y }) && isCoasting) this.velocity = { x: 0, y: 0 };
    if (isMoving) this.frame = requestAnimationFrame(this.tick);
    else this.anchor = null;
  };

  private local(event: PointerEvent | WheelEvent): Point {
    const rect = this.element.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  private onWheel = (event: WheelEvent) => {
    event.preventDefault();
    const pixels = event.deltaMode === 1 ? event.deltaY * LINE_HEIGHT_PIXELS : event.deltaY;
    const speed = event.ctrlKey ? PINCH_WHEEL_SPEED : WHEEL_SPEED;
    const screen = this.local(event);
    this.anchor = { screen, plot: this.plotAt(screen.x, screen.y) };
    this.zoomTarget = clamp(this.zoomTarget - pixels * speed, LOG_HOME, LOG_MAX);
    if (prefersReducedMotion()) {
      const zoom = Math.exp(this.zoomTarget);
      this.set({ zoom, ...this.centerFor(zoom, screen, this.anchor.plot) });
      this.anchor = null;
      return;
    }
    this.start();
  };

  private onPointerDown = (event: PointerEvent) => {
    if (event.button !== 0) return;
    this.element.setPointerCapture(event.pointerId);
    this.pointers.set(event.pointerId, this.local(event));
    // Touching the plot catches it mid-coast.
    this.velocity = { x: 0, y: 0 };
    this.samples = [];
  };

  private onPointerMove = (event: PointerEvent) => {
    const previous = this.pointers.get(event.pointerId);
    if (!previous) return;
    const current = this.local(event);
    const others = [...this.pointers.entries()].filter(([id]) => id !== event.pointerId);
    const other = others[0]?.[1];
    let zoom = this.camera.zoom;
    let { x, y } = this.camera;
    if (other) {
      // Pinch: zoom by the change in finger spread, around their midpoint, following the
      // fingers directly. It takes over from any eased wheel zoom.
      const before = Math.hypot(previous.x - other.x, previous.y - other.y);
      const after = Math.hypot(current.x - other.x, current.y - other.y);
      if (before > 0) {
        const middle = { x: (current.x + other.x) / 2, y: (current.y + other.y) / 2 };
        const plot = this.plotAt(middle.x, middle.y);
        zoom = clamp(zoom * (after / before), HOME.zoom, MAX_ZOOM);
        ({ x, y } = this.centerFor(zoom, middle, plot));
      }
      this.anchor = null;
      this.zoomTarget = Math.log(zoom);
      this.samples = [];
    } else {
      this.samples.push({ ...current, time: event.timeStamp });
      while (this.samples.length > 2 && event.timeStamp - this.samples[0]!.time > VELOCITY_WINDOW_MS) {
        this.samples.shift();
      }
    }
    const scale = this.pixelsPerUnit(zoom) * (other ? 2 : 1);
    this.set({ zoom, x: x - (current.x - previous.x) / scale, y: y + (current.y - previous.y) / scale });
    this.pointers.set(event.pointerId, current);
  };

  private onPointerEnd = (event: PointerEvent) => {
    if (!this.pointers.delete(event.pointerId)) return;
    const { samples } = this;
    this.samples = [];
    // Lifting one finger of a pinch leaves the other to drag on, without a fling.
    if (this.pointers.size > 0 || event.type === "pointercancel" || prefersReducedMotion()) return;
    const first = samples[0];
    const last = samples[samples.length - 1];
    if (!first || !last || first === last || event.timeStamp - last.time > RELEASE_REST_MS) return;
    const seconds = (last.time - first.time) / 1000;
    if (seconds <= 0) return;
    this.velocity = { x: (last.x - first.x) / seconds, y: (last.y - first.y) / seconds };
    this.start();
  };
}
