import type { BrushKind } from "./brushes";

// The coloring tool's sounds, made in the browser: there are no files to load. They are soft, short, and follow the
// device's own volume and (on iPhone and iPad) its silent switch. Browsers allow sound only from the first touch on.

/** This long after the last sound the audio rests: as long as it runs, it keeps a computer from going to sleep. */
const REST_MS = 15_000;

let audio: AudioContext | null = null;
let out: GainNode | null = null;
let on = true;
let resting = 0;

/** Turned off, nothing plays. The choice itself is kept in ./preferences.ts. */
export function setSound(next: boolean) {
  on = next;
  if (!next) lift();
}

/**
 * Starting the device's audio can hold everything up for half a second. So it is done once the picture is there, and not
 * with the first touch.
 */
export function wakeSound() {
  if (!on || !("AudioContext" in window)) return;
  if (!audio) {
    audio = new AudioContext();
    out = audio.createGain();
    out.gain.value = 0.5;
    out.connect(audio.destination);
  }
  window.clearTimeout(resting);
  resting = window.setTimeout(() => void audio?.suspend().catch(() => {}), REST_MS);
}

function ready() {
  if (!on) return null;
  wakeSound();
  if (!audio || !out) return null;
  if (audio.state !== "running") void audio.resume().catch(() => {});
  return { audio, out };
}

/** One note that fades out by itself. `to` slides it to another pitch. */
function note(pitch: number, { to = pitch, length = 0.16, loud = 0.2, after = 0, shape = "sine" as OscillatorType } = {}) {
  const sound = ready();
  if (!sound) return;
  const start = sound.audio.currentTime + after;
  const voice = sound.audio.createOscillator(), volume = sound.audio.createGain();
  voice.type = shape;
  voice.frequency.setValueAtTime(pitch, start);
  if (to !== pitch) voice.frequency.exponentialRampToValueAtTime(to, start + length * 0.8);
  volume.gain.setValueAtTime(0.0001, start);
  volume.gain.exponentialRampToValueAtTime(loud, start + 0.012);
  volume.gain.exponentialRampToValueAtTime(0.0001, start + length);
  voice.connect(volume).connect(sound.out);
  voice.start(start);
  voice.stop(start + length + 0.02);
}

/** Notes that sound good in any order, so picking colors is like playing a xylophone. */
const SCALE = [0, 2, 4, 7, 9];
const scaleNote = (index: number) => 392 * 2 ** ((SCALE[index % 5] + 12 * Math.floor((index % 15) / 5)) / 12);

export const playColor = (index: number) => note(scaleNote(Math.max(0, index)), { length: 0.34, loud: 0.16, shape: "triangle" });
export const playTap = () => note(520, { to: 640, length: 0.07, loud: 0.1 });
/** A slider's quiet tick, higher the further up it is (0 to 1). */
export const playStep = (share: number) => note(380 + 480 * share, { length: 0.05, loud: 0.05 });
/** A drop of paint: up for a fill, down when a shape is wiped clean. */
export const playFill = (kind: "fill" | "wipe") => (kind === "fill" ? note(300, { to: 820, length: 0.2, loud: 0.24 }) : note(560, { to: 240, length: 0.2, loud: 0.16 }));
export const playBack = () => note(460, { to: 330, length: 0.12, loud: 0.12 });
export const playForward = () => note(330, { to: 460, length: 0.12, loud: 0.12 });
export function playCheer() {
  [0, 1, 2, 3, 4].forEach((step) => note(scaleNote([0, 2, 3, 5, 7][step]), { after: step * 0.1, length: 0.5, loud: 0.17, shape: "triangle" }));
  [0, 1, 2, 3].forEach((step) => note(1568 * 2 ** (SCALE[step] / 12), { after: 0.55 + step * 0.07, length: 0.4, loud: 0.05 }));
}

// --- The brush on the paper --------------------------------------------------------------------------------------------

/** How bright the rubbing of each tool sounds (Hz), and how loud. */
const RUB: Record<BrushKind | "eraser", [number, number]> = {
  crayon: [1700, 0.16], pencil: [3600, 0.13], chalk: [2700, 0.16], marker: [1100, 0.07], paint: [620, 0.13], water: [480, 0.12], glitter: [5200, 0.08], rainbow: [900, 0.1], eraser: [800, 0.16],
};
let rubbing: { source: AudioBufferSourceNode; tone: BiquadFilterNode; volume: GainNode } | null = null;
let hiss: AudioBuffer | null = null;

export function rub(speed: number, tool: BrushKind | "eraser") {
  const sound = ready();
  if (!sound) return;
  const { audio: player, out: speaker } = sound;
  if (!rubbing) {
    if (!hiss) {
      hiss = player.createBuffer(1, player.sampleRate, player.sampleRate);
      const samples = hiss.getChannelData(0);
      for (let index = 0; index < samples.length; index++) samples[index] = Math.random() * 2 - 1;
    }
    const source = player.createBufferSource(), tone = player.createBiquadFilter(), volume = player.createGain();
    source.buffer = hiss;
    source.loop = true;
    tone.type = "bandpass";
    tone.Q.value = 0.8;
    volume.gain.value = 0;
    source.connect(tone).connect(volume).connect(speaker);
    source.start();
    rubbing = { source, tone, volume };
  }
  const [pitch, loud] = RUB[tool], now = player.currentTime;
  const quick = Math.min(1, speed / 2.2);
  rubbing.tone.frequency.setTargetAtTime(pitch * (0.85 + quick * 0.4), now, 0.03);
  rubbing.volume.gain.cancelScheduledValues(now);
  rubbing.volume.gain.setTargetAtTime(loud * quick, now, 0.025);
  // A hand that rests makes no sound.
  rubbing.volume.gain.setTargetAtTime(0, now + 0.07, 0.04);
}

export function lift() {
  if (!rubbing || !audio) return;
  const { source, volume } = rubbing, now = audio.currentTime;
  rubbing = null;
  volume.gain.cancelScheduledValues(now);
  volume.gain.setTargetAtTime(0, now, 0.03);
  source.stop(now + 0.2);
}
