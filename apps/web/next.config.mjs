import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Boucles vivantes : posées dans public/videos/loops par scripts/illustrations/fetch-loops.mjs
// (predev / prebuild), donc AVANT ce fichier. La série peinte de l'accueil et des photos par
// défaut remplace des fichiers du dépôt : on ne bascule dessus que si elle est bien là.
const loopsDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "public", "videos", "loops");
const suPainted = ["welcome-hero-v2.jpg", "welcome-hero-v2.mp4", "photo-accueil.jpg", "photo-entree.jpg", "photo-cour.jpg", "photo-salle.jpg", "photo-piscine.jpg"].every((f) =>
  existsSync(path.join(loopsDir, f))
);

/** @type {import('next').NextConfig} */
const nextConfig = {
  env: { NEXT_PUBLIC_SU_PAINTED: suPainted ? "1" : "0" },
  // apple-app-site-association n'a pas d'extension : Content-Type JSON explicite (Universal Links iOS).
  async headers() {
    return [{ source: "/.well-known/apple-app-site-association", headers: [{ key: "Content-Type", value: "application/json" }] }];
  },
  // Le web ne parle jamais directement à la base : tout passe par l'API (apps/api, port 3001)
  // via les Server Components / Server Actions — le JWT vit dans un cookie httpOnly, jamais
  // exposé au JavaScript client (CLAUDE.md §1.4).
  experimental: {
    // Imports ciblés (pas de baril) : seules les briques d'animation réellement utilisées sont
    // embarquées ; les fonctions lourdes (layout, glisser) arrivent après l'hydratation.
    optimizePackageImports: ["motion", "framer-motion"],
    serverActions: {
      // Téléversement de documents (bucket 50 MiB) : le fichier transite par la Server Action
      // avant l'upload signé vers Supabase Storage.
      bodySizeLimit: "52mb",
    },
  },
};

export default nextConfig;
