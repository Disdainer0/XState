import { readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const wallpaperDirectory = path.join(root, "public", "custom-wallpapers");
const outputFile = path.join(root, "app", "custom-wallpapers.generated.ts");
const supportedExtensions = new Set([".png", ".jpg", ".jpeg", ".webp", ".avif", ".gif"]);

const files = (await readdir(wallpaperDirectory, { withFileTypes: true }))
  .filter((entry) => entry.isFile() && !entry.name.startsWith("."))
  .map((entry) => entry.name)
  .filter((name) => supportedExtensions.has(path.extname(name).toLowerCase()))
  .sort((left, right) => left.localeCompare(right, undefined, { sensitivity: "base" }));

const wallpapers = files.map((filename) => ({
  name: path.basename(filename, path.extname(filename)),
  category: "Custom",
  image: `/XState/custom-wallpapers/${encodeURIComponent(filename)}`,
}));

await writeFile(
  outputFile,
  `export const customWallpapers: { name: string; category: string; image: string }[] = ${JSON.stringify(wallpapers, null, 2)};\n`,
);
