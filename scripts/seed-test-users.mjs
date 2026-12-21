// Test data: fake accounts that like, save, download, print and share crafts, so every craft's page looks used: 70 to
// 240 likes (real ones included), more saves than likes, fewer shares, and more of everything on older crafts.
// Nothing is dated before its craft was made or before the person joined. New accounts all join today: to spread
// when they joined over the months before, run scripts/seed-test-users-backdate.sql and then --activity.
//
//   node --env-file=.env scripts/seed-test-users.mjs            add 1250 test accounts and their activity
//   node --env-file=.env scripts/seed-test-users.mjs 2000       the same, with another number of accounts
//   node --env-file=.env scripts/seed-test-users.mjs --activity   make the test accounts' likes, saves, downloads, prints and shares again
//   node --env-file=.env scripts/seed-test-users.mjs --countries  give test accounts that are already there their countries again
//   node --env-file=.env scripts/seed-test-users.mjs --remove   take all of it out again
//
// The accounts come from twenty countries. The app keeps no country of its own, so each account carries it where the
// app does keep things: the country code, language and full name on the account (user_metadata), a local name, who
// they are and their paper size in user_profiles, and the site and page they first came from in user_acquisition.
//
// The admin dashboard leaves all of it out: the accounts have app_metadata.seed = true, and their profiles, download
// histories and download events have is_test = true (migration 202612210001). The pages people see count them.
//
// Everything it adds can be told apart from real data, so --remove needs no list of what was added:
//   accounts          email ends in @seed.lovely.test (an address that can never receive mail)
//   email_leads       the same addresses, marked unsubscribed, so no automatic or dashboard email goes to them
//   download events   is_test = true
//   shares            sharer starts with 5eed5eed5eed5eed
// Likes, saves and download histories belong to the accounts and go when the accounts do.
import { randomBytes } from "node:crypto";

import { createClient } from "@supabase/supabase-js";

const EMAIL_DOMAIN = "seed.lovely.test";
const LEAD_SOURCE = "seed-test";
const SHARER_MARK = "5eed5eed5eed5eed";
const DAY_MS = 86_400_000;
// The fewest likes and downloads a craft's page shows, and the most saves.
const LOWEST = 70;
const HIGHEST = 350;

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (run with --env-file=.env).");
  process.exit(1);
}
const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

const chunks = (items, size) => Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));
const must = ({ data, error }, what) => {
  if (error) throw new Error(`${what}: ${error.message}`);
  return data;
};

// "Random" numbers that are the same again for the same seed.
function randomFrom(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// [code, share of accounts, language, paper, search site, first names, family names]
const COUNTRIES = [
  ["IN", 22, "hi", "a4", "google.co.in", ["Aarav", "Priya", "Ananya", "Rohan", "Sneha", "Vikram", "Meera", "Kavya", "Arjun", "Divya"], ["Sharma", "Patel", "Iyer", "Singh", "Reddy", "Gupta", "Nair", "Mehta"]],
  ["US", 16, "en", "letter", "google.com", ["Emily", "Jessica", "Michael", "Ashley", "Sarah", "David", "Megan", "Lauren", "Tyler", "Hannah"], ["Johnson", "Miller", "Davis", "Anderson", "Thompson", "Garcia", "Walker", "Nguyen"]],
  ["GB", 7, "en", "a4", "google.co.uk", ["Olivia", "Charlotte", "Harry", "Amelia", "George", "Isla", "Poppy", "Oliver"], ["Smith", "Taylor", "Evans", "Wright", "Hughes", "Clarke", "Khan"]],
  ["BR", 7, "pt", "a4", "google.com.br", ["Mariana", "Camila", "Lucas", "Beatriz", "Juliana", "Rafael", "Fernanda", "Larissa"], ["Silva", "Santos", "Oliveira", "Souza", "Costa", "Pereira", "Almeida"]],
  ["DE", 6, "de", "a4", "google.de", ["Anna", "Lena", "Julia", "Lukas", "Sophie", "Katharina", "Jonas", "Miriam"], ["Müller", "Schmidt", "Weber", "Fischer", "Wagner", "Becker", "Hoffmann"]],
  ["FR", 5, "fr", "a4", "google.fr", ["Camille", "Chloé", "Léa", "Julien", "Manon", "Élodie", "Thomas", "Aurélie"], ["Martin", "Bernard", "Dubois", "Lefèvre", "Moreau", "Laurent", "Girard"]],
  ["ES", 4, "es", "a4", "google.es", ["Lucía", "Carmen", "Marta", "Pablo", "Elena", "Javier", "Irene", "Nuria"], ["García", "Fernández", "López", "Martínez", "Sánchez", "Romero", "Navarro"]],
  ["MX", 4, "es", "letter", "google.com.mx", ["Sofía", "Valeria", "Ximena", "Diego", "Daniela", "Fernanda", "Alejandro", "Regina"], ["Hernández", "González", "Ramírez", "Flores", "Torres", "Morales", "Cruz"]],
  ["IT", 4, "it", "a4", "google.it", ["Giulia", "Chiara", "Francesca", "Marco", "Sara", "Alessia", "Luca", "Martina"], ["Rossi", "Russo", "Ferrari", "Esposito", "Bianchi", "Romano", "Ricci"]],
  ["JP", 4, "ja", "a4", "google.co.jp", ["陽子", "美咲", "さくら", "結衣", "大輔", "葵", "真由美", "健太"], ["佐藤", "鈴木", "高橋", "田中", "渡辺", "伊藤", "山本"]],
  ["NL", 3, "nl", "a4", "google.nl", ["Sanne", "Lotte", "Emma", "Daan", "Femke", "Anouk", "Bram", "Marieke"], ["de Jong", "Jansen", "de Vries", "van den Berg", "Bakker", "Visser", "Smit"]],
  ["RU", 3, "ru", "a4", "yandex.ru", ["Анна", "Мария", "Екатерина", "Ольга", "Дмитрий", "Наталья", "Алексей", "Светлана"], ["Иванова", "Смирнова", "Кузнецова", "Попова", "Соколова", "Лебедева", "Новикова"]],
  ["CA", 3, "en", "letter", "google.ca", ["Chloe", "Liam", "Madison", "Noah", "Avery", "Brooke", "Ethan", "Claire"], ["Tremblay", "Roy", "Campbell", "Wilson", "MacDonald", "Gagnon", "Singh"]],
  ["AU", 3, "en", "a4", "google.com.au", ["Matilda", "Zoe", "Jack", "Ruby", "Lachlan", "Mia", "Georgia", "Cooper"], ["Williams", "Kelly", "Ryan", "Harris", "Murphy", "Nguyen", "Jones"]],
  ["PT", 2, "pt", "a4", "google.pt", ["Inês", "Matilde", "Tiago", "Catarina", "Joana", "Rui", "Leonor"], ["Ferreira", "Rodrigues", "Carvalho", "Marques", "Lopes", "Pinto"]],
  ["AR", 2, "es", "a4", "google.com.ar", ["Agustina", "Florencia", "Martina", "Matías", "Micaela", "Rocío", "Santiago"], ["Gómez", "Díaz", "Álvarez", "Benítez", "Acosta", "Medina"]],
  ["ID", 2, "en", "a4", "google.co.id", ["Putri", "Dewi", "Siti", "Rizky", "Ayu", "Indah", "Budi"], ["Wijaya", "Santoso", "Pratama", "Hidayat", "Kusuma", "Lestari"]],
  ["PH", 2, "en", "letter", "google.com.ph", ["Maria", "Angelica", "Kristine", "Jasmine", "Paolo", "Bea", "Carlo"], ["Santos", "Reyes", "Cruz", "Bautista", "Garcia", "Mendoza"]],
  ["ZA", 1.5, "en", "a4", "google.co.za", ["Thandi", "Lerato", "Nomsa", "Zanele", "Pieter", "Anika", "Sipho"], ["Nkosi", "Dlamini", "Botha", "Naidoo", "van der Merwe", "Mokoena"]],
  ["AE", 1.5, "en", "a4", "google.ae", ["Fatima", "Aisha", "Mariam", "Noura", "Omar", "Layla", "Hessa"], ["Al Mansoori", "Al Hashimi", "Khan", "Al Suwaidi", "Rahman", "Al Nuaimi"]],
];
const COUNTRY_TOTAL = COUNTRIES.reduce((sum, country) => sum + country[1], 0);
const LANDINGS = ["", "", "", "/browse", "/search", "/sets", "/craft-classes"];

/** Who test account number `index` is: always the same, so it can be worked out again for accounts already made. */
function personFor(index) {
  const random = randomFrom(977 * (index + 1));
  const from = (list) => list[Math.floor(random() * list.length)];
  let at = random() * COUNTRY_TOTAL;
  const [country, , language, paper, search, firstNames, familyNames] = COUNTRIES.find((entry) => (at -= entry[1]) < 0) ?? COUNTRIES[0];
  const first = from(firstNames);
  const family = from(familyNames);
  // Family name first, without a space, where that is how names are written.
  const name = country === "JP" ? `${family}${first}` : `${first} ${family}`;
  // In India and where the site has no translation, most people read English.
  const locale = country === "IN" && random() < 0.7 ? "en" : language;
  // Not everyone has set their paper size or said who they are.
  const paperSize = random() < 0.7 ? paper : null;
  const role = random() < 0.85 ? from(["parent", "parent", "parent", "parent", "teacher", "teacher", "school", "other"]) : null;
  const source = from([
    { utm_source: "instagram", utm_medium: "social", referrer_host: "instagram.com" },
    { utm_source: "instagram", utm_medium: "social", utm_campaign: "reels", referrer_host: "l.instagram.com" },
    { utm_source: "pinterest", utm_medium: "social", referrer_host: "pinterest.com" },
    { referrer_host: search },
    { referrer_host: search },
    { referrer_host: search },
    { utm_source: "facebook", utm_medium: "paid", utm_campaign: "printables", referrer_host: "facebook.com" },
    { utm_source: "newsletter", utm_medium: "email" },
    { referrer_host: "youtube.com" },
    {},
    {},
  ]);
  return {
    metadata: { full_name: name, country, locale },
    profile: { parent_name: name, role, paper_size: paperSize },
    acquisition: { utm_source: null, utm_medium: null, utm_campaign: null, referrer_host: null, ...source, landing_path: `/${locale}${from(LANDINGS)}` },
  };
}

/** Gives each account its name, who they are, paper size and where they came from. `accounts`: { id, index, created }. */
async function describe(accounts) {
  const random = randomFrom(4242);
  const profiles = [];
  const sources = [];
  for (const { id, index, created } of accounts) {
    const person = personFor(index);
    // Most finished onboarding; the rest stopped part-way.
    profiles.push({ user_id: id, is_test: true, ...person.profile, onboarding_completed_at: random() < 0.8 ? created : null });
    sources.push({ user_id: id, ...person.acquisition, first_seen_at: new Date(new Date(created).getTime() - Math.floor(random() * 3 * DAY_MS)).toISOString() });
  }
  for (const part of chunks(profiles, 500)) must(await supabase.from("user_profiles").upsert(part, { onConflict: "user_id" }), "Unable to save profiles");
  for (const part of chunks(sources, 500)) must(await supabase.from("user_acquisition").upsert(part, { onConflict: "user_id" }), "Unable to save where accounts came from");
}

const indexOf = (email) => Number(email.match(/^seed-(\d+)@/)?.[1] ?? 1) - 1;

/** For test accounts made before they had countries, or to set them again. */
async function setCountries() {
  const accounts = await seedAccounts();
  if (accounts.length === 0) throw new Error("There are no test accounts. Run without --countries first.");
  let done = 0;
  await inParallel(accounts, 8, async (account) => {
    for (let attempt = 1; ; attempt += 1) {
      const { error } = await supabase.auth.admin.updateUserById(account.id, { user_metadata: personFor(indexOf(account.email)).metadata });
      if (!error) break;
      if (attempt === 5) throw new Error(`Unable to update ${account.email}: ${error.message}`);
      await new Promise((resolve) => setTimeout(resolve, attempt * 1500));
    }
    done += 1;
    if (done % 100 === 0) console.log(`  ${done}/${accounts.length}`);
  });
  await describe(accounts.map((account) => ({ id: account.id, index: indexOf(account.email), created: account.created_at })));
  const perCountry = new Map();
  for (const account of accounts) {
    const { country } = personFor(indexOf(account.email)).metadata;
    perCountry.set(country, (perCountry.get(country) ?? 0) + 1);
  }
  console.log(`Done: ${accounts.length} accounts in ${perCountry.size} countries.`, [...perCountry].sort((a, b) => b[1] - a[1]).map(([country, count]) => `${country} ${count}`).join(", "));
}

async function seedAccounts() {
  const users = [];
  for (let page = 1; ; page += 1) {
    const data = must(await supabase.auth.admin.listUsers({ page, perPage: 1000 }), "Unable to list accounts");
    users.push(...data.users.filter((user) => user.email?.endsWith(`@${EMAIL_DOMAIN}`)));
    if (data.users.length < 1000) return users;
  }
}

/** Runs `work` for every item, a few at a time. */
async function inParallel(items, limit, work) {
  let next = 0;
  await Promise.all(Array.from({ length: limit }, async () => {
    while (next < items.length) {
      const index = next;
      next += 1;
      await work(items[index], index);
    }
  }));
}

async function insertAll(table, rows, what) {
  for (const part of chunks(rows, 500)) must(await supabase.from(table).insert(part), what);
}

async function readAll(table, columns, order) {
  const all = [];
  for (let from = 0; ; from += 1000) {
    const rows = must(await supabase.from(table).select(columns).order(order).range(from, from + 999), `Unable to read ${table}`);
    all.push(...rows);
    if (rows.length < 1000) return all;
  }
}

/** Adds `change(count)` to each craft's stored total of downloads and prints together. */
async function changeTotals(perTemplate, change) {
  // Read again just before writing, to lose as few real downloads as possible.
  await inParallel([...perTemplate], 8, async ([templateId, count]) => {
    const row = must(await supabase.from("templates").select("download_count").eq("id", templateId).single(), "Unable to read a craft's total");
    must(await supabase.from("templates").update({ download_count: Math.max(0, (row.download_count ?? 0) + change(count)) }).eq("id", templateId), "Unable to change a craft's total");
  });
}

/** Takes out what the test accounts did, and leaves the accounts. */
async function clearActivity(accounts) {
  // Download events have no owner: the test ones are the flagged ones.
  const perTemplate = new Map();
  for (let from = 0; ; from += 1000) {
    const rows = must(await supabase.from("template_download_events").select("template_id").eq("is_test", true).order("id").range(from, from + 999), "Unable to read download events");
    for (const row of rows) perTemplate.set(row.template_id, (perTemplate.get(row.template_id) ?? 0) + 1);
    if (rows.length < 1000) break;
  }
  await inParallel([...perTemplate.keys()], 8, async (templateId) => {
    must(await supabase.from("template_download_events").delete().eq("is_test", true).eq("template_id", templateId), "Unable to remove download events");
  });
  await changeTotals(perTemplate, (count) => -count);
  const shares = must(await supabase.from("template_shares").delete().like("sharer", `${SHARER_MARK}%`).select("template_id"), "Unable to remove shares");
  // Removing a collection removes the saves in it.
  for (const part of chunks(accounts.map((account) => account.id), 100)) {
    for (const table of ["template_likes", "template_collections", "template_downloads"]) must(await supabase.from(table).delete().in("user_id", part), `Unable to clear ${table}`);
  }
  const events = [...perTemplate.values()].reduce((sum, count) => sum + count, 0);
  console.log(`Removed ${events} download and print events, ${shares.length} shares, and the test accounts' likes and saves.`);
}

/**
 * Gives every published craft likes, saves, downloads, prints and shares that look like a real page's: more saves than
 * likes, fewer shares, more of everything on crafts that have been up for longer, and nothing dated before the
 * craft was made or before the person joined. `accounts`: { id, created }.
 */
async function addActivity(accounts) {
  const templates = must(await supabase.from("templates").select("id, created_at").eq("status", "published").order("created_at"), "Unable to load crafts");
  if (templates.length === 0) throw new Error("There are no published crafts.");
  // The same numbers on every run. About a fifth of accounts only looked around.
  const random = randomFrom(7021221);
  const people = accounts.filter(() => random() > 0.2).map((account) => ({ id: account.id, joined: new Date(account.created).getTime() }));
  if (people.length < HIGHEST) throw new Error(`${accounts.length} test accounts are too few for ${HIGHEST} saves on one craft: at least ${Math.ceil(HIGHEST / 0.75)} are needed.`);

  // What real people did counts towards the number shown, so it is taken off what is added.
  const tally = (rows, keyOf) => {
    const sets = new Map();
    for (const row of rows) sets.set(row.template_id, (sets.get(row.template_id) ?? new Set()).add(keyOf(row)));
    return (templateId) => sets.get(templateId)?.size ?? 0;
  };
  const [likeRows, shareRows, collectionRows, itemRows, eventRows] = await Promise.all([
    readAll("template_likes", "template_id, user_id", "template_id"),
    readAll("template_shares", "template_id, sharer", "template_id"),
    readAll("template_collections", "id, user_id", "id"),
    readAll("template_collection_items", "template_id, collection_id", "template_id"),
    readAll("template_download_events", "id, template_id, kind", "id"),
  ]);
  const ownerOf = new Map(collectionRows.map((row) => [row.id, row.user_id]));
  const real = {
    likes: tally(likeRows, (row) => row.user_id),
    shares: tally(shareRows, (row) => row.sharer),
    saves: tally(itemRows, (row) => ownerOf.get(row.collection_id)),
    downloads: tally(eventRows.filter((row) => row.kind !== "print"), (row) => row.id),
    prints: tally(eventRows.filter((row) => row.kind === "print"), (row) => row.id),
  };

  const now = Date.now();
  /** When this person did something with a craft: mostly in its first days, never before it was made or they joined. */
  const when = (made, person) => {
    const afterCraft = made + (now - made) * random() ** 1.7;
    // Someone who joined later found it soon after joining.
    const afterJoining = person.joined + 10 * 60_000 + random() ** 2 * 3 * DAY_MS;
    // Not in the future either, and for a craft made minutes ago still after it was made.
    const latest = now - random() * Math.min(20 * 60_000, now - made);
    return new Date(Math.min(latest, Math.max(afterCraft, afterJoining))).toISOString();
  };
  /** Different people, as many as it takes for the craft to show `shown` once the real ones are counted. */
  const some = (shown, already) => {
    const picked = new Set();
    while (picked.size < Math.max(0, shown - already)) picked.add(people[Math.floor(random() * people.length)]);
    return [...picked];
  };

  const collections = new Map();
  const likes = [];
  const saves = [];
  const histories = [];
  const events = [];
  const shares = [];
  const added = new Map();
  for (const { id: templateId, created_at: createdAt } of templates) {
    const made = new Date(createdAt).getTime();
    // A craft gathers most of what it will get in its first weeks. Some crafts are simply liked more than others.
    const settled = Math.min(1, 0.3 + 0.7 * Math.sqrt((now - made) / DAY_MS / 40));
    const liked = Math.round(LOWEST + 170 * random() ** 1.3 * settled);
    // People save a printable to make it later more often than they like it, and pass it on less often: a third to a half as often.
    const saved = Math.min(HIGHEST, Math.round(liked * (1.08 + random() * 0.37)));
    const shared = Math.max(4, Math.round(liked * (0.28 + random() * 0.2)));
    const downloaded = Math.max(LOWEST, Math.round(liked * (0.9 + random() * 0.55)));
    const printed = Math.round(downloaded * (0.35 + random() * 0.45));

    for (const person of some(liked, real.likes(templateId))) likes.push({ user_id: person.id, template_id: templateId, created_at: when(made, person) });
    for (const person of some(saved, real.saves(templateId))) {
      const at = when(made, person);
      const collection = collections.get(person.id) ?? { id: crypto.randomUUID(), user_id: person.id, name: "Saved crafts", created_at: at };
      // The collection was made with the first craft saved in it.
      if (at < collection.created_at) collection.created_at = at;
      collections.set(person.id, collection);
      saves.push({ collection_id: collection.id, template_id: templateId, created_at: at });
    }
    // Some people download, some print, some do both. Either way the craft is in their download history once, from the first time.
    const got = new Map();
    for (const [kind, shown, already] of [["download", downloaded, real.downloads(templateId)], ["print", printed, real.prints(templateId)]]) {
      for (const person of some(shown, already)) {
        const at = when(made, person);
        events.push({ template_id: templateId, is_test: true, kind, paper_size: random() < 0.3 ? "letter" : "a4", created_at: at });
        if (!got.has(person.id) || at < got.get(person.id)) got.set(person.id, at);
        added.set(templateId, (added.get(templateId) ?? 0) + 1);
      }
    }
    for (const [userId, at] of got) histories.push({ user_id: userId, template_id: templateId, is_test: true, created_at: at });
    for (let count = Math.max(0, shared - real.shares(templateId)); count > 0; count -= 1) {
      shares.push({ template_id: templateId, sharer: SHARER_MARK + randomBytes(24).toString("hex"), created_at: when(made, people[Math.floor(random() * people.length)]) });
    }
  }

  console.log("Adding likes, saves, downloads, prints and shares…");
  await insertAll("template_likes", likes, "Unable to add likes");
  await insertAll("template_collections", [...collections.values()], "Unable to add collections");
  await insertAll("template_collection_items", saves, "Unable to add saves");
  await insertAll("template_downloads", histories, "Unable to add download histories");
  await insertAll("template_download_events", events, "Unable to add download events");
  await insertAll("template_shares", shares, "Unable to add shares");
  await changeTotals(added, (count) => count);
  const prints = events.filter((event) => event.kind === "print").length;
  console.log(`Done: ${templates.length} crafts, ${likes.length} likes, ${saves.length} saves, ${events.length - prints} downloads, ${prints} prints, ${shares.length} shares.`);
}

async function seed(total) {
  if ((await seedAccounts()).length > 0) {
    console.error("Test accounts are already there. Run with --activity to make what they did again, or --remove first.");
    process.exit(1);
  }
  const emails = Array.from({ length: total }, (_, index) => `seed-${String(index + 1).padStart(5, "0")}@${EMAIL_DOMAIN}`);

  // First, so there is never a moment when an automatic email could go to one of them.
  await insertAll("email_leads", emails.map((email) => ({ email, source: LEAD_SOURCE, unsubscribed_at: new Date().toISOString() })), "Unable to mark the test addresses as unsubscribed");

  console.log(`Creating ${total} test accounts…`);
  const ids = new Array(total);
  const created = new Array(total);
  let done = 0;
  await inParallel(emails, 8, async (email, index) => {
    for (let attempt = 1; ; attempt += 1) {
      const { data, error } = await supabase.auth.admin.createUser({ email, email_confirm: true, app_metadata: { seed: true }, user_metadata: personFor(index).metadata });
      if (!error && data.user) { ids[index] = data.user.id; created[index] = data.user.created_at; break; }
      if (attempt === 5) throw new Error(`Unable to create ${email}: ${error?.message}`);
      await new Promise((resolve) => setTimeout(resolve, attempt * 1500));
    }
    done += 1;
    if (done % 100 === 0) console.log(`  ${done}/${total}`);
  });

  await describe(ids.map((id, index) => ({ id, index, created: created[index] })));
  await addActivity(ids.map((id, index) => ({ id, created: created[index] })));
}

/** The same accounts, with what they did made again from nothing. */
async function redoActivity() {
  const accounts = (await seedAccounts()).sort((a, b) => a.email.localeCompare(b.email));
  if (accounts.length === 0) throw new Error("There are no test accounts. Run without --activity first.");
  await clearActivity(accounts);
  await addActivity(accounts.map((account) => ({ id: account.id, created: account.created_at })));
}

async function remove() {
  const accounts = await seedAccounts();
  await clearActivity(accounts);

  // Their profiles and whatever else they have go with them.
  let done = 0;
  await inParallel(accounts, 8, async (account) => {
    for (let attempt = 1; ; attempt += 1) {
      const { error } = await supabase.auth.admin.deleteUser(account.id);
      if (!error) break;
      if (attempt === 5) throw new Error(`Unable to remove ${account.email}: ${error.message}`);
      await new Promise((resolve) => setTimeout(resolve, attempt * 1500));
    }
    done += 1;
    if (done % 100 === 0) console.log(`  ${done}/${accounts.length}`);
  });
  console.log(`Removed ${accounts.length} test accounts.`);

  // Last, so the accounts are never there without it.
  must(await supabase.from("email_leads").delete().eq("source", LEAD_SOURCE).like("email", `%@${EMAIL_DOMAIN}`), "Unable to remove the test addresses");
  console.log("Removed the test addresses from the unsubscribed list. All test data is gone.");
}

const args = process.argv.slice(2);
if (args.includes("--remove")) {
  await remove();
} else if (args.includes("--activity")) {
  await redoActivity();
} else if (args.includes("--countries")) {
  await setCountries();
} else {
  const total = Number(args[0] ?? 1250);
  if (!Number.isInteger(total) || total < 1 || total > 5000) {
    console.error("Give a number of accounts between 1 and 5000.");
    process.exit(1);
  }
  await seed(total);
}
