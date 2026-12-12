/**
 * Brings the login scene to life. Every character has a small "brain": a function that looks at what is going on
 * in its area, walks to where it is needed and does the next thing. Brains restart from the top whenever a
 * character is picked up and dropped, so wherever it lands it walks back and carries on.
 *
 * Classroom: the teacher prints, the kids come up one by one for a template, sit down, make it and show it.
 * Home: the kid finishes a craft, reaches for the tablet, the parent says no screens and prints a new craft.
 * Studio: the Lovely team take turns putting the day's new craft on the board; it flies off to the printers.
 * Baby Rio sleeps in his cot; Lovely looks in on him now and then.
 * Little ones: the helper brings a new sheet to whoever has finished.
 */
import { ACTS, SPOTS, type Act, type Face, type Pt } from "./map";

type Gsap = typeof import("gsap").gsap;
type DraggableStatic = typeof import("gsap/Draggable").Draggable;

const ABORT = Symbol("abort");
type Pose = { sit: boolean; face: Face; act: Act; carry: string };
type Actor = {
  id: string; el: HTMLElement; base: Pt; pos: Pt; size: number; home: Pose; pose: Pose;
  cancel: (() => void) | null; held: boolean; brain: (a: Actor) => Promise<void>;
};

const ICONS = {
  heart: '<svg viewBox="0 0 24 24"><path d="M12 21C5 15.5 2.5 12 2.5 8.4C2.5 5.4 4.8 3.2 7.6 3.2C9.4 3.2 11 4.1 12 5.6C13 4.1 14.6 3.2 16.4 3.2C19.2 3.2 21.5 5.4 21.5 8.4C21.5 12 19 15.5 12 21Z" fill="#ff5f8f"/></svg>',
  star: '<svg viewBox="0 0 24 24"><path d="M12 2.5L14.9 8.6L21.5 9.5L16.7 14.1L17.9 20.7L12 17.5L6.1 20.7L7.3 14.1L2.5 9.5L9.1 8.6Z" fill="#ffc21a"/></svg>',
  idea: '<svg viewBox="0 0 24 24"><path d="M12 2.5C7.9 2.5 5 5.5 5 9.2C5 11.6 6.2 13.2 7.6 14.6C8.3 15.3 8.6 16 8.6 17H15.4C15.4 16 15.7 15.3 16.4 14.6C17.8 13.2 19 11.6 19 9.2C19 5.5 16.1 2.5 12 2.5Z" fill="#ffc21a"/><rect x="8.8" y="18.2" width="6.4" height="3.2" rx="1.6" fill="#ff8a1f"/></svg>',
  print: '<svg viewBox="0 0 24 24"><rect x="6" y="2.5" width="12" height="8" rx="1.5" fill="#fff" stroke="#7fb8ff" stroke-width="1.6"/><rect x="2.5" y="8.5" width="19" height="9" rx="3" fill="#7fb8ff"/><rect x="6" y="14" width="12" height="7.5" rx="1.5" fill="#fff" stroke="#7fb8ff" stroke-width="1.6"/><path d="M9 17.6H15" stroke="#ff5f8f" stroke-width="1.6" stroke-linecap="round"/></svg>',
  noScreen: '<svg viewBox="0 0 24 24"><rect x="7" y="4.5" width="10" height="15" rx="2.2" fill="#5b8cff"/><rect x="8.6" y="6.4" width="6.8" height="10" rx="0.8" fill="#cfe6ff"/><circle cx="12" cy="12" r="9.6" fill="none" stroke="#ff4d5e" stroke-width="2.4"/><path d="M5.4 5.4L18.6 18.6" stroke="#ff4d5e" stroke-width="2.4" stroke-linecap="round"/></svg>',
};
type Icon = keyof typeof ICONS;

const CRAFT_COLOURS = ["#ff5f6d", "#2f8fff", "#ffc21a", "#19c7a0", "#9a6cf0", "#ff8a1f"];

export function startScene(root: HTMLElement, gsap: Gsap, Draggable: DraggableStatic) {
  let dead = false;
  const now = () => gsap.ticker.time;
  const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const find = <T extends Element>(selector: string) => root.querySelector<T>(selector);

  // ---- Small things in the scene the story changes -------------------------------------------------------------
  const sheet = (id: string, visible: boolean, fill?: number) => {
    const el = find<SVGGElement>(`[data-sheet="${id}"]`);
    if (!el) return;
    el.style.display = visible ? "" : "none";
    if (fill !== undefined) el.querySelector("[data-fill]")?.setAttribute("opacity", String(fill));
  };
  const flyer = find<HTMLElement>("[data-fly]");
  const flight = { p: 0 };
  let flights = 0;
  const fly = () => {
    if (!flyer) return;
    const from = SPOTS.boardTop, to = flights++ % 2 ? SPOTS.homePrinterTop : SPOTS.classPrinterTop;
    flight.p = 0;
    gsap.killTweensOf(flight);
    gsap.to(flight, { p: 1, duration: 1.7, ease: "power1.inOut", onUpdate: () => {
      const p = flight.p;
      gsap.set(flyer, { x: from[0] + (to[0] - from[0]) * p, y: from[1] + (to[1] - from[1]) * p - Math.sin(Math.PI * p) * 70, rotation: p * 340, opacity: Math.min(1, p * 12, (1 - p) * 8) });
    } });
  };
  let cards = 0;
  const newCard = () => {
    const card = find<SVGGElement>("[data-new]");
    if (!card) return;
    cards += 1;
    card.querySelector("[data-new-fill]")?.setAttribute("fill", CRAFT_COLOURS[cards % CRAFT_COLOURS.length]);
    gsap.fromTo(card, { opacity: 0, y: -8 }, { opacity: 1, y: 0, duration: 0.45, ease: "back.out(2.4)" });
  };

  // ---- Actors ------------------------------------------------------------------------------------------------
  const actors = new Map<string, Actor>();
  root.querySelectorAll<HTMLElement>("[data-actor]").forEach((el) => {
    const base: Pt = [Number(el.dataset.x), Number(el.dataset.y)];
    const home: Pose = { sit: el.dataset.sit === "1", face: (el.dataset.face as Face) ?? "l", act: (el.dataset.act as Act) ?? "idle", carry: el.dataset.carry ?? "none" };
    gsap.set(el, { x: 0, y: 0 });
    actors.set(el.dataset.actor ?? "", { id: el.dataset.actor ?? "", el, base, pos: [...base] as Pt, size: Number(el.dataset.size) || 1, home, pose: { ...home }, cancel: null, held: false, brain: async () => {} });
  });

  const setPose = (a: Actor, next: Partial<Pose>) => {
    a.pose = { ...a.pose, ...next };
    const { sit, face, act, carry } = a.pose;
    const moves = ACTS[act];
    a.el.dataset.sit = sit ? "1" : "0";
    a.el.dataset.face = face;
    a.el.dataset.carry = carry;
    a.el.style.setProperty("--a0", `${moves.near[0]}deg`);
    a.el.style.setProperty("--a1", `${moves.near[1]}deg`);
    a.el.style.setProperty("--b0", `${moves.far[0]}deg`);
    a.el.style.setProperty("--b1", `${moves.far[1]}deg`);
    a.el.style.setProperty("--at", `${moves.near[2]}s`);
  };
  const sync = (a: Actor) => {
    a.pos = [a.base[0] + Number(gsap.getProperty(a.el, "x")), a.base[1] + Number(gsap.getProperty(a.el, "y"))];
    if (!a.held) a.el.style.zIndex = String(Math.round(a.pos[1]) + 2);
  };

  // Everything a brain waits on can be cancelled, which is how picking a character up stops what it was doing.
  const stop = (a: Actor) => { const cancel = a.cancel; a.cancel = null; cancel?.(); a.el.dataset.walk = "0"; };
  const tween = (a: Actor, target: object, vars: Record<string, unknown>) => new Promise<void>((resolve, reject) => {
    if (dead) return reject(ABORT);
    const running = gsap.to(target, { ...vars, onComplete: () => { a.cancel = null; resolve(); } });
    a.cancel = () => { running.kill(); reject(ABORT); };
  });
  const sleep = (a: Actor, seconds: number) => new Promise<void>((resolve, reject) => {
    if (dead) return reject(ABORT);
    const call = gsap.delayedCall(seconds, () => { a.cancel = null; resolve(); });
    a.cancel = () => { call.kill(); reject(ABORT); };
  });
  const until = async (a: Actor, test: () => boolean) => { while (!test()) await sleep(a, 0.2); };

  const go = async (a: Actor, to: Pt) => {
    const dx = to[0] - a.pos[0], dy = to[1] - a.pos[1], d = Math.hypot(dx, dy);
    if (d < 1.5) return;
    const away = dy < -Math.abs(dx) * 0.35;
    setPose(a, { sit: false, face: dx < 0 ? (away ? "bl" : "l") : away ? "br" : "r", act: a.pose.carry === "none" || a.pose.carry === "tool" ? "walk" : "hold" });
    a.el.dataset.walk = "1";
    await tween(a, a.el, { x: to[0] - a.base[0], y: to[1] - a.base[1], duration: Math.min(3.4, Math.max(0.25, d / (52 * Math.sqrt(a.size)))), ease: "none", onUpdate: () => sync(a) });
    a.el.dataset.walk = "0";
    sync(a);
  };

  const bubble = (a: Actor, icon: Icon, big = false, hold = 1.5) => {
    const el = document.createElement("div");
    el.className = `ps-bubble${big ? " ps-big" : ""}`;
    el.style.left = `${16 * a.size}px`;
    el.innerHTML = ICONS[icon];
    a.el.appendChild(el);
    gsap.fromTo(el, { scale: 0 }, { scale: 1, duration: 0.3, ease: "back.out(2.2)" });
    gsap.to(el, { scale: 0, opacity: 0, delay: hold, duration: 0.22, onComplete: () => el.remove() });
  };

  const print = async (a: Actor, id: string) => {
    const paper = find<SVGGElement>(`[data-paper="${id}"]`);
    if (!paper) return;
    gsap.set(paper, { x: 0, y: 0, opacity: 1 });
    bubble(a, "print", false, 1.1);
    await tween(a, paper, { x: -13, y: 7.5, duration: 1, ease: "power2.out" });
    await sleep(a, 0.35);
    gsap.set(paper, { x: 0, y: 0 });
  };

  const run = async (a: Actor) => {
    try {
      while (!dead) await a.brain(a);
    } catch (error) {
      if (error !== ABORT) console.error(error);
    }
  };

  // ---- Classroom ----------------------------------------------------------------------------------------------
  const C = { phase: "make" as "print" | "handout" | "make" | "show", turn: 0, has: [true, true, true, true], inHand: [false, false, false, false], prog: [0.6, 0.35, 0.75, 0.5], teacherHas: false };
  const teacher = actors.get("t1");
  const teacherReady = () => !!teacher && !teacher.held && C.phase === "handout" && dist(teacher.pos, SPOTS.handout) < 3;

  const student = (i: number) => async (a: Actor) => {
    const seat = SPOTS.seats[i], aisle = SPOTS.aisles[i];
    await sleep(a, 0.25);
    if (C.inHand[i]) {
      setPose(a, { carry: "sheet" });
      if (dist(a.pos, SPOTS.take) < 30) await go(a, aisle);
      await go(a, seat);
      C.inHand[i] = false; C.has[i] = true; C.prog[i] = 0;
      sheet(`s${i}`, true, 0);
      if (C.turn === i) C.turn += 1;
      return;
    }
    if (C.phase === "handout" && !C.has[i] && C.turn === i) {
      setPose(a, { carry: "none" });
      if (dist(a.pos, seat) < 30) await go(a, aisle);
      await go(a, SPOTS.take);
      setPose(a, { face: "bl", act: "idle" });
      await until(a, teacherReady);
      setPose(a, { act: "wave" });
      await sleep(a, 0.6);
      C.inHand[i] = true;
      return;
    }
    await go(a, seat);
    if (C.phase === "show") { setPose(a, { sit: true, face: i % 2 ? "r" : "l", act: "wave", carry: "craft" }); await sleep(a, 0.6); return; }
    if (C.phase === "make" && C.has[i] && C.prog[i] < 1) {
      setPose(a, a.home);
      await sleep(a, 0.45);
      C.prog[i] = Math.min(1, C.prog[i] + 0.034 + i * 0.005);
      sheet(`s${i}`, true, C.prog[i]);
      if (C.prog[i] >= 1) bubble(a, "star");
      return;
    }
    setPose(a, { sit: true, face: "br", act: C.has[i] && C.phase === "make" ? "clap" : "idle", carry: "none" });
    await sleep(a, 0.5);
  };

  const teach = async (a: Actor) => {
    await sleep(a, 0.25);
    if (C.phase === "print") {
      if (!C.teacherHas) {
        setPose(a, { carry: "none" });
        await go(a, SPOTS.classPrinter);
        setPose(a, { face: "bl", act: "point" });
        await print(a, "class");
        C.teacherHas = true;
      }
      setPose(a, { carry: "sheets" });
      await go(a, SPOTS.handout);
      C.turn = 0;
      C.phase = "handout";
    } else if (C.phase === "handout") {
      setPose(a, { carry: "sheets" });
      await go(a, SPOTS.handout);
      setPose(a, { face: "l", act: "hold" });
      if (C.has.every(Boolean)) { C.teacherHas = false; C.phase = "make"; }
      await sleep(a, 0.3);
    } else if (C.phase === "make") {
      setPose(a, { carry: "none" });
      await go(a, SPOTS.teach);
      setPose(a, { face: "r", act: "point" });
      await sleep(a, 0.5);
      if (C.prog.every((value) => value >= 1)) {
        [0, 1, 2, 3].forEach((i) => sheet(`s${i}`, false));
        C.phase = "show";
        bubble(a, "heart");
      }
    } else {
      setPose(a, { carry: "none" });
      await go(a, SPOTS.teach);
      setPose(a, { face: "l", act: "clap" });
      await sleep(a, 4.5);
      C.has = [false, false, false, false];
      C.prog = [0, 0, 0, 0];
      C.phase = "print";
    }
  };

  // ---- Home ---------------------------------------------------------------------------------------------------
  const H = { phase: "craft" as "craft" | "show" | "tablet" | "no" | "print", prog: 0.45, kidHasTablet: false, kidSettled: false, parentHas: false };
  const tabletInBasket = (inside: boolean) => { const el = find<SVGGElement>("[data-tablet]"); if (el) el.style.display = inside ? "" : "none"; };
  const homeKid = actors.get("kid");

  const kid = async (a: Actor) => {
    await sleep(a, 0.25);
    if (H.phase === "tablet") {
      if (!H.kidHasTablet) {
        setPose(a, { carry: "none" });
        await go(a, SPOTS.basket);
        await sleep(a, 0.4);
        H.kidHasTablet = true;
        tabletInBasket(false);
      }
      setPose(a, { carry: "tablet" });
      await go(a, SPOTS.kid);
      setPose(a, { sit: true, face: "r", act: "read" });
      H.kidSettled = true;
      await sleep(a, 0.4);
      return;
    }
    if (H.phase === "no") {
      setPose(a, { carry: "tablet" });
      await go(a, SPOTS.basket);
      await sleep(a, 0.3);
      H.kidHasTablet = false;
      tabletInBasket(true);
      setPose(a, { carry: "none" });
      bubble(a, "idea");
      H.phase = "print";
      return;
    }
    await go(a, SPOTS.kid);
    if (H.phase === "craft") {
      setPose(a, a.home);
      await sleep(a, 0.45);
      H.prog = Math.min(1, H.prog + 0.04);
      sheet("home", true, H.prog);
      if (H.prog >= 1) { sheet("home", false); H.phase = "show"; bubble(a, "heart"); }
    } else if (H.phase === "show") {
      setPose(a, { sit: true, face: "l", act: "wave", carry: "craft" });
      await sleep(a, 3.6);
      H.phase = "tablet";
    } else {
      setPose(a, { sit: true, face: "r", act: "clap", carry: "none" });
      await sleep(a, 0.5);
    }
  };

  const parent = async (a: Actor) => {
    await sleep(a, 0.25);
    if (H.phase === "tablet" || H.phase === "no") {
      const settled = H.kidSettled && !!homeKid && !homeKid.held && dist(homeKid.pos, SPOTS.kid) < 3;
      if (H.phase === "tablet" && !settled) { await go(a, SPOTS.sofa); setPose(a, a.home); await sleep(a, 0.4); return; }
      setPose(a, { carry: "none" });
      await go(a, SPOTS.scold);
      setPose(a, { face: "l", act: H.phase === "tablet" ? "point" : "idle" });
      if (H.phase === "tablet") {
        bubble(a, "noScreen", true, 2.2);
        await sleep(a, 2.4);
        H.kidSettled = false;
        H.phase = "no";
      } else await sleep(a, 0.3);
      return;
    }
    if (H.phase === "print") {
      if (!H.parentHas) {
        setPose(a, { carry: "none" });
        await go(a, SPOTS.homePrinter);
        setPose(a, { face: "bl", act: "point" });
        await print(a, "home");
        H.parentHas = true;
      }
      setPose(a, { carry: "sheet" });
      await go(a, SPOTS.drop);
      setPose(a, { face: "l", act: "hold" });
      await sleep(a, 0.4);
      H.parentHas = false; H.prog = 0;
      sheet("home", true, 0);
      setPose(a, { carry: "none" });
      bubble(a, "heart");
      H.phase = "craft";
      return;
    }
    await go(a, SPOTS.sofa);
    setPose(a, H.phase === "show" ? { sit: true, face: "l", act: "clap", carry: "none" } : a.home);
    await sleep(a, 0.5);
  };

  // ---- Lovely studio ------------------------------------------------------------------------------------------
  const S = { turn: 0, next: now() + 3.5, peek: now() + 7 };
  const maker = (k: number) => async (a: Actor) => {
    await sleep(a, 0.3);
    if (S.turn === k && now() > S.next) {
      setPose(a, { carry: "sheet" });
      await go(a, SPOTS.board);
      setPose(a, { face: "bl", act: "point", carry: "none" });
      await sleep(a, 0.5);
      newCard();
      bubble(a, "star");
      fly();
      S.turn = (k + 1) % 4;
      S.next = now() + 8;
      await sleep(a, 1.2);
      return;
    }
    if (k === 2 && now() > S.peek) {
      setPose(a, { carry: "none" });
      await go(a, SPOTS.peek);
      setPose(a, { face: "r", act: "idle" });
      bubble(a, "heart");
      await sleep(a, 1.8);
      S.peek = now() + 16;
      return;
    }
    await go(a, SPOTS.team[k]);
    setPose(a, a.home);
    await sleep(a, 0.7);
  };
  /** Baby Rio: fast asleep. Lifted out of the cot, he toddles straight back to it. */
  const baby = async (a: Actor) => {
    await sleep(a, 0.3);
    await go(a, SPOTS.team[4]);
    setPose(a, a.home);
    await sleep(a, 1.5);
  };

  // ---- Little ones --------------------------------------------------------------------------------------------
  const L = { prog: [0.5, 0.15, 0.8], need: [false, false, false], round: 0 };
  const tot = (j: number) => async (a: Actor) => {
    await sleep(a, 0.25);
    await go(a, SPOTS.tots[j]);
    if (L.need[j]) { setPose(a, { ...a.home, act: "clap", carry: "none" }); await sleep(a, 0.5); return; }
    setPose(a, a.home);
    await sleep(a, 0.5);
    L.prog[j] = Math.min(1, L.prog[j] + 0.028 + j * 0.006);
    sheet(`l${j}`, true, L.prog[j]);
    if (L.prog[j] >= 1) { L.need[j] = true; bubble(a, "heart"); }
  };
  const helper = async (a: Actor) => {
    await sleep(a, 0.25);
    const j = L.need.indexOf(true);
    if (j >= 0) {
      setPose(a, { carry: "sheet" });
      await go(a, SPOTS.helper[j]);
      setPose(a, { face: "l", act: "hold" });
      await sleep(a, 0.5);
      L.need[j] = false; L.prog[j] = 0;
      sheet(`l${j}`, true, 0);
      setPose(a, { carry: "none" });
      return;
    }
    setPose(a, { carry: "none" });
    await go(a, SPOTS.helper[L.round % 3]);
    setPose(a, { face: "l", act: L.round % 2 ? "clap" : "point" });
    await sleep(a, 2.6);
    L.round += 1;
  };

  const brains: Record<string, (a: Actor) => Promise<void>> = {
    t1: teach, s0: student(0), s1: student(1), s2: student(2), s3: student(3), kid, parent,
    m0: maker(0), m1: maker(1), m2: maker(2), m3: maker(3), m4: baby, l0: tot(0), l1: tot(1), l2: tot(2), t2: helper,
  };
  tabletInBasket(true);
  actors.forEach((a) => { a.brain = brains[a.id] ?? (async (self: Actor) => { await sleep(self, 2); }); void run(a); });

  // ---- Touch: pick anyone up, drop them anywhere, tap for a hop. Furniture springs back. -----------------------
  let top = 3000;
  const draggables: { kill: () => void }[] = [];
  actors.forEach((a) => {
    a.el.style.cursor = "grab";
    const hopper = a.el.firstElementChild;
    draggables.push(Draggable.create(a.el, {
      type: "x,y",
      zIndexBoost: false,
      onPress() { a.held = true; stop(a); top += 1; a.el.style.zIndex = String(top); a.el.style.cursor = "grabbing"; },
      onDragStart() { a.el.dataset.drag = "1"; setPose(a, { sit: false, act: "dangle" }); },
      onRelease() {
        a.held = false;
        a.el.dataset.drag = "0";
        a.el.style.cursor = "grab";
        sync(a);
        if (hopper) gsap.fromTo(hopper, { y: -10 }, { y: 0, duration: 0.45, ease: "bounce.out" });
        void run(a);
      },
      onClick() {
        if (hopper) gsap.fromTo(hopper, { y: 0 }, { y: -16, duration: 0.18, yoyo: true, repeat: 1, ease: "power2.out" });
        bubble(a, a.id.startsWith("m") ? "star" : "heart", false, 1);
      },
    })[0]);
  });
  root.querySelectorAll<HTMLElement>('[data-nudge="prop"], [data-nudge="printer"]').forEach((el) => {
    el.dataset.z = el.style.zIndex;
    el.style.cursor = "grab";
    draggables.push(Draggable.create(el, {
      type: "x,y",
      zIndexBoost: false,
      onPress() { top += 1; el.style.zIndex = String(top); el.style.cursor = "grabbing"; },
      onRelease() { el.style.cursor = "grab"; gsap.to(el, { x: 0, y: 0, duration: 1.1, ease: "elastic.out(1,.45)", onComplete: () => { el.style.zIndex = el.dataset.z ?? ""; } }); },
    })[0]);
  });

  return () => {
    dead = true;
    actors.forEach((a) => { stop(a); a.el.dataset.drag = "0"; });
    draggables.forEach((draggable) => draggable?.kill());
    gsap.killTweensOf(flight);
    gsap.killTweensOf(root.querySelectorAll("*"));
    root.querySelectorAll(".ps-bubble").forEach((el) => el.remove());
  };
}
