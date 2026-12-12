/**
 * Kid avatars: a fixed set of child portraits, ten boys and ten girls, in public/avatars/boys and /girls.
 * A kid's avatar is stored as the portrait's id ("boys-01-sunny"). Pure data, safe on the server and in the browser.
 */
export type KidGender = "boy" | "girl";
export type Avatar = { id: string; src: string; gender: KidGender };

const BOYS = ["sunny", "orbit", "sprout", "kai", "captain", "finn", "ace", "cedar", "milo", "rio"];
const GIRLS = ["poppy", "luna", "zuri", "maple", "mei", "skye", "iris", "nova", "wren", "aanya"];

const portraits = (folder: "boys" | "girls", gender: KidGender, names: string[]): Avatar[] =>
  names.map((name, index) => {
    const file = `${String(index + 1).padStart(2, "0")}-${name}`;
    return { id: `${folder}-${file}`, src: `/avatars/${folder}/${file}.png`, gender };
  });

const boys = portraits("boys", "boy", BOYS);
const girls = portraits("girls", "girl", GIRLS);

/** Every avatar a kid can pick, boys and girls taking turns. */
export const AVATARS: Avatar[] = boys.flatMap((boy, index) => [boy, girls[index]]);

const avatarsFor = (gender: KidGender) => AVATARS.filter((avatar) => avatar.gender === gender);

/** The same-numbered avatar of the other set, used when a kid's gender changes. */
export function avatarForGender(id: string, gender: KidGender) {
  const current = AVATARS.find((avatar) => avatar.id === id);
  if (current?.gender === gender) return id;
  const list = avatarsFor(gender);
  const position = current ? avatarsFor(current.gender).indexOf(current) : 0;
  return list[position % list.length].id;
}

// Kids saved before these portraits have one of the old ids. They keep their old picture until it is changed.
const LEGACY = ["fox", "bear", "bunny", "lion", "panda", "frog", "koala", "cat", "dog", "owl", "unicorn", "dino"];
const legacySrc = (id: string) => `/avatars/avatar_${String(LEGACY.indexOf(id) + 1).padStart(2, "0")}.png`;

export const isValidAvatar = (id: unknown): id is string => typeof id === "string" && (AVATARS.some((avatar) => avatar.id === id) || LEGACY.includes(id));
/** The picture for an avatar id; anything unknown falls back to the first one. */
export const avatarSrc = (id: string | null | undefined) => AVATARS.find((avatar) => avatar.id === id)?.src ?? (id && LEGACY.includes(id) ? legacySrc(id) : AVATARS[0].src);
