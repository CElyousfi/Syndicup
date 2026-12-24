// Boucles vivantes (déc. 2026) — pose dans les 2 apps les scènes peintes animées, avant un build.
//
//   node scripts/illustrations/fetch-loops.mjs [mobile|web|all]      (défaut : all)
//
//   mobile → apps/mobile/assets/videos/<nom>.mp4 + .jpg  (pictogrammes : .webp + .jpg) — 113 fichiers, ≈ 15,8 Mo
//   web    → apps/web/public/videos/loops/<nom>.webm + .mp4 + .jpg  (pictogrammes : .webp + .jpg) — 157 fichiers
//
// 59 visuels :
//   · 35 scènes (empty-*, ok-*, offline, auth-*, err-*), 5 affiches (poster-*), 10 pictogrammes (quick-*) ;
//   · onboarding peint (ob-<n>-<nom>-v2) : il PREND LA PLACE des vidéos d'origine du dépôt quand il est
//     posé (SuIllustration.painted côté mobile) ;
//   · 5 images par défaut de la résidence, peintes (photo-<clé>.jpg, images fixes) : idem (SU_PAINTED côté web).
//
// Pourquoi au build : ces fichiers ont été produits hors du dépôt et n'ont pas pu y être déposés.
// Ils tiennent dans UNE archive, vérifiée par son empreinte SHA-256. Sans eux rien ne casse : les
// deux apps retombent sur les illustrations d'avant (SuIllustration.hasLoop côté mobile, repli
// `onError` côté web) — mais l'app sort alors SANS ses boucles. Avant un build destiné aux stores,
// lancer ce script et vérifier qu'il affiche « posés ».
//
// À faire dès que possible : déposer le contenu de l'archive dans le dépôt (git), retirer ce script
// et ses appels (apps/web/package.json, .github/workflows) ainsi que les lignes de .gitignore.
import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ARCHIVE = {
  url: "https://d2ol7oe51mr4n9.cloudfront.net/user_3KPt2Irzw1JtWTWVPuKFINSjv2H/d0d0ffd1-8122-4cdb-9497-c174e374a207.tar",
  sha256: "64a445a9c8e5b6f5f9eec5db3563822837fb689d161c257d22641562eff179ec",
};

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
// `marker` : témoin de pose, tenu HORS du dossier des fichiers (rien de plus dans le bundle de l'app).
const TARGETS = {
  mobile: {
    dir: path.join(ROOT, "apps", "mobile", "assets", "videos"),
    marker: path.join(ROOT, "apps", "mobile", ".loops.json"),
    ext: /\.(mp4|jpg|webp)$/,
  },
  web: {
    dir: path.join(ROOT, "apps", "web", "public", "videos", "loops"),
    marker: path.join(ROOT, "apps", "web", ".loops.json"),
    ext: /\.(mp4|webm|jpg|webp)$/,
  },
};
// Seuls ces noms sont acceptés : jamais un fichier existant du dépôt (welcome-hero.*, ob-<n>-<nom>.*) n'est écrasé.
// L'archive contient aussi `welcome-hero-v2` et `auth-login` : non posés — la connexion et l'accueil
// gardent leur art d'origine (décision du 24/12).
const NAME = /^(?!auth-login\.)(?:(?:empty|ok|poster|quick|auth|err|photo)-[a-z]+|offline|ob-[1-4]-[a-z]+-v2)\.(?:mp4|webm|jpg|webp)$/;

async function download() {
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const res = await fetch(ARCHIVE.url, { signal: AbortSignal.timeout(120_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return Buffer.from(await res.arrayBuffer());
    } catch (err) {
      console.warn(`[boucles] tentative ${attempt}/3 : ${err instanceof Error ? err.message : err}`);
      await new Promise((r) => setTimeout(r, 600 * attempt));
    }
  }
  return null;
}

/** Déjà posés : même archive, et tous ses fichiers encore présents dans le dossier. */
async function upToDate({ dir, marker, ext }) {
  try {
    const seen = JSON.parse(await readFile(marker, "utf8"));
    if (seen.sha256 !== ARCHIVE.sha256 || !(seen.files > 0)) return false;
    const present = (await readdir(dir)).filter((f) => NAME.test(f) && ext.test(f)).length;
    return present >= seen.files;
  } catch {
    return false;
  }
}

async function main() {
  const arg = process.argv[2] ?? "all";
  const wanted = arg === "all" ? Object.keys(TARGETS) : [arg];
  if (wanted.some((t) => !TARGETS[t])) {
    console.error("usage : node scripts/illustrations/fetch-loops.mjs [mobile|web|all]");
    process.exit(2);
  }
  const todo = [];
  for (const t of wanted) if (!(await upToDate(TARGETS[t]))) todo.push(t);
  if (todo.length === 0) {
    console.log("[boucles] déjà en place");
    return;
  }

  const buf = await download();
  if (!buf) {
    console.warn("[boucles] archive injoignable : les apps garderont les illustrations d'avant.");
    return;
  }
  if (createHash("sha256").update(buf).digest("hex") !== ARCHIVE.sha256) {
    console.warn("[boucles] empreinte inattendue : archive ignorée.");
    return;
  }

  // Archive tar simple : des fichiers à plat, noms courts. Rien d'autre n'est accepté.
  const files = [];
  let offset = 0;
  while (offset + 512 <= buf.length) {
    const header = buf.subarray(offset, offset + 512);
    const name = header.subarray(0, 100).toString("utf8").replace(/\0[\s\S]*$/, "");
    if (!name) break;
    const size = Number.parseInt(header.subarray(124, 136).toString("utf8").replace(/\0[\s\S]*$/, "").trim(), 8) || 0;
    const type = header[156];
    offset += 512;
    if ((type === 0 || type === 48) && NAME.test(name)) files.push({ name, data: buf.subarray(offset, offset + size) });
    offset += Math.ceil(size / 512) * 512;
  }

  for (const t of todo) {
    const { dir, marker, ext } = TARGETS[t];
    await mkdir(dir, { recursive: true });
    let count = 0;
    for (const f of files) {
      if (!ext.test(f.name)) continue;
      await writeFile(path.join(dir, f.name), f.data);
      count += 1;
    }
    await writeFile(marker, `${JSON.stringify({ sha256: ARCHIVE.sha256, files: count })}\n`);
    console.log(`[boucles] ${t} : ${count} fichiers posés dans ${path.relative(ROOT, dir)}`);
  }
}

main().catch((err) => {
  console.warn(`[boucles] ignoré : ${err instanceof Error ? err.message : err}`);
});
