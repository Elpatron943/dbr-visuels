// Publie dans Sanity les articles KPI du dossier kpi-articles/ (un JSON par article).
// L'image du tableau de bord est lue dans blog/<slug>/tableau-de-bord.png puis envoyée comme asset.
import { readFile, readdir } from "node:fs/promises";
import { existsSync } from "node:fs";

const PROJECT = "mlmsq89t";
const DATASET = "production";
const API = `https://${PROJECT}.api.sanity.io/v2024-01-01`;
const token = process.env.SANITY_TOKEN;
if (!token) { console.error("SANITY_TOKEN manquant"); process.exit(1); }
const only = (process.env.ONLY || "").split(/\s+/).filter(Boolean);

async function uploadImage(path, filename) {
  const res = await fetch(`${API}/assets/images/${DATASET}?filename=${encodeURIComponent(filename)}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "image/png" },
    body: await readFile(path),
  });
  if (!res.ok) throw new Error(`upload ${filename}: ${res.status} ${await res.text()}`);
  return (await res.json()).document._id;
}

const files = (await readdir("kpi-articles")).filter((f) => f.endsWith(".json"));
let n = 0;
for (const f of files) {
  const slug = f.replace(/\.json$/, "");
  if (only.length && !only.includes(slug)) continue;
  const doc = JSON.parse(await readFile(`kpi-articles/${f}`, "utf8"));
  const png = `blog/${slug}/tableau-de-bord.png`;
  const img = doc.body.find((b) => b._type === "image");
  if (img) {
    if (!existsSync(png)) throw new Error(`image absente : ${png}`);
    img.asset = { _type: "reference", _ref: await uploadImage(png, `tableau-de-bord-${slug}.png`) };
  }
  const res = await fetch(`${API}/data/mutate/${DATASET}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ mutations: [{ createOrReplace: doc }, { delete: { id: `drafts.${doc._id}` } }] }),
  });
  if (!res.ok) throw new Error(`publication ${slug}: ${res.status} ${await res.text()}`);
  console.log(`publié : ${slug}`);
  n++;
}
console.log(`${n} article(s) publié(s)`);
