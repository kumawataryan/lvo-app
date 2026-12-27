import type { ColoringEngine } from "./engine";
import { newWorkId, saveWork, type Work } from "./works";

/** How long the hand has to rest before the picture is saved. */
const REST_MS = 1600;
/** The longer side of the small copy that "My art" shows. */
const PREVIEW_SIDE = 640;

/** Saves a picture by itself while it is being colored, so nobody ever has to think of it. */
export class Keeper {
  private timer = 0;
  private changed = false;
  /** One save after the other, in the order they were asked for. */
  private last: Promise<unknown> = Promise.resolve();

  /**
   * @param about What is being colored.
   * @param id The work it goes on with, or null for a new one: that gets its name (`onNamed`) with the first color on it.
   * @param onFailed The device would not keep it (no room, or a private window).
   * @param colors The colors used in it, which are kept with it.
   */
  constructor(private engine: ColoringEngine, private about: Pick<Work, "picture" | "sheet">, private id: string | null, private events: { onNamed: (id: string) => void; onFailed: () => void; colors?: () => string[] }) {}

  /** Something changed on the page. */
  touch() {
    this.changed = true;
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => { if (this.engine.drawing) this.touch(); else void this.save(); }, REST_MS);
  }

  /** Saves right away whatever is not saved yet. */
  save() {
    // A fill that the brush is still going over counts as done, and says so through `touch`: it is finished before looking.
    this.engine.settle();
    window.clearTimeout(this.timer);
    // A new page that was colored and wiped or undone again is still a new page.
    if (!this.changed || (!this.id && !this.engine.colored)) return this.last;
    this.changed = false;
    // The copies are taken now, so coloring can go on while they are being written.
    const copies = Promise.all([this.engine.save(), this.engine.picture(PREVIEW_SIDE, "image/jpeg", 0.86)]).catch(() => null);
    const colors = this.events.colors?.();
    this.last = this.last.then(async () => {
      try {
        const made = await copies;
        if (!made) throw new Error("The picture could not be copied.");
        const [paint, preview] = made;
        const id = this.id ?? newWorkId();
        await saveWork({ id, ...this.about, paint, preview, updatedAt: Date.now(), ...(colors && { colors }) });
        if (!this.id) { this.id = id; this.events.onNamed(id); }
      } catch {
        this.changed = true;
        this.events.onFailed();
      }
    });
    return this.last;
  }
}
