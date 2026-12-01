// Limits how many card previews have a video player loaded at once. Each is a whole embedded page, so cards stay
// images until one is wanted. A player is then kept (paused) while its card is on screen, so going back is instant,
// until the place is needed for a newer one.
export type PlayerSlot = { grant: () => void; revoke: () => void };

const MAX_HOVER_PLAYERS = 4;
const MAX_TOUCH_PLAYERS = 2;
const active: PlayerSlot[] = [];
const waiting: PlayerSlot[] = [];

function remove(list: PlayerSlot[], slot: PlayerSlot) {
  const index = list.indexOf(slot);
  if (index >= 0) list.splice(index, 1);
  return index >= 0;
}

/** A hovered card takes the place of the one hovered longest ago. On touch screens a card waits for a free place. */
export function requestPlayer(slot: PlayerSlot, hover: boolean) {
  if (hover) {
    const known = remove(active, slot);
    while (active.length >= MAX_HOVER_PLAYERS) active.shift()!.revoke();
    active.push(slot);
    if (!known) slot.grant();
  } else if (!active.includes(slot) && !waiting.includes(slot)) {
    if (active.length >= MAX_TOUCH_PLAYERS) waiting.push(slot);
    else {
      active.push(slot);
      slot.grant();
    }
  }
}

export function releasePlayer(slot: PlayerSlot) {
  remove(waiting, slot);
  if (!remove(active, slot)) return;
  slot.revoke();
  const next = waiting.shift();
  if (next) {
    active.push(next);
    next.grant();
  }
}
