// Rebuilds messages/<language>.ts (en.ts, es.ts, de.ts…) from the JSON files in each messages/<language> folder.
// Run after adding a file: node scripts/build-messages-index.mjs
// Each file is one namespace, named after the file: messages/en/common.json → useTranslations("common").
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

const root = new URL("../messages/", import.meta.url);
const names = (locale) => readdirSync(new URL(`${locale}/`, root)).filter((file) => file.endsWith(".json")).map((file) => file.slice(0, -5)).sort();

const keys = (value, prefix = "") => Object.entries(value).flatMap(([key, child]) => (child && typeof child === "object" ? keys(child, `${prefix}${key}.`) : [`${prefix}${key}`]));
const read = (locale, name) => JSON.parse(readFileSync(new URL(`${locale}/${name}.json`, root), "utf8"));

const english = names("en");
let problems = 0;
// Every folder in messages/ is a language.
const languages = readdirSync(root, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
for (const locale of languages) {
  const found = names(locale);
  for (const name of found) if (!/^[a-z][A-Za-z0-9]*$/.test(name)) { console.error(`${locale}/${name}.json: name the file in camelCase`); problems++; }
  for (const name of english) {
    if (!found.includes(name)) { console.error(`${locale}/${name}.json is missing`); problems++; continue; }
    const want = keys(read("en", name));
    const have = new Set(keys(read(locale, name)));
    for (const key of want) if (!have.has(key)) { console.error(`${locale}/${name}.json: missing "${key}"`); problems++; }
    for (const key of have) if (!want.includes(key)) { console.error(`${locale}/${name}.json: extra "${key}"`); problems++; }
  }
  const lines = [
    "// Written by scripts/build-messages-index.mjs. Don't edit by hand.",
    ...english.map((name) => `import ${name} from "./${locale}/${name}.json";`),
    "",
    `const messages = { ${english.join(", ")} };`,
    "",
    "export default messages;",
    "",
  ];
  writeFileSync(new URL(`${locale}.ts`, root), lines.join("\n"));
}
if (problems) process.exit(1);
console.log(`${english.length} namespaces, ${languages.join(", ")} match.`);
