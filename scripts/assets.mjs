// 二进制资源（队标、海报、子集字体）的仓库内保存方式：
// 源码快照推送只支持 UTF-8 文本，所以图片/字体以 base64 文本
// 存在 assets-b64/ 下（与 client/src/assets/ 同构，文件名加 .b64），
// 构建前解码还原。换了图片/字体后跑 `bun scripts/assets.mjs encode`
// 重新生成 .b64 并一起提交。
//
//   bun scripts/assets.mjs encode   # client/src/assets → assets-b64
//   bun scripts/assets.mjs decode   # assets-b64 → client/src/assets（只补缺失）

import { existsSync } from "node:fs";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const ASSETS_DIR = join(root, "client/src/assets");
const B64_DIR = join(root, "assets-b64");
const BINARY_EXT = /\.(webp|png|jpe?g|gif|woff2?|ttf|otf)$/i;
// 只打包界面实际引用的资源；未引用的旧图不进仓库。
const USED = [
  "ag-banner-2027-spring.webp",
  "ag-vs-tes-poster.webp",
  "ag-vs-jdg-poster.webp",
  "a-yin-sharkie-q-scene.webp",
  "a-yin-qr-logo.webp",
];

async function walk(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(p)));
    else out.push(p);
  }
  return out;
}

export async function encodeAssets() {
  const files = (await walk(ASSETS_DIR)).filter((p) => {
    const rel = relative(ASSETS_DIR, p);
    return BINARY_EXT.test(rel) && (USED.includes(rel) || rel.startsWith("logos/") || rel.startsWith("fonts/"));
  });
  for (const p of files) {
    const rel = relative(ASSETS_DIR, p);
    const dest = join(B64_DIR, `${rel}.b64`);
    await mkdir(dirname(dest), { recursive: true });
    const b64 = (await readFile(p)).toString("base64");
    await writeFile(dest, `${b64.replace(/(.{76})/g, "$1\n")}\n`);
    console.log(`encode ${rel}`);
  }
  console.log(`共 ${files.length} 个资源`);
}

export async function decodeAssets() {
  if (!existsSync(B64_DIR)) return;
  let restored = 0;
  for (const p of await walk(B64_DIR)) {
    if (!p.endsWith(".b64")) continue;
    const rel = relative(B64_DIR, p).slice(0, -".b64".length);
    const dest = join(ASSETS_DIR, rel);
    if (existsSync(dest)) continue;
    await mkdir(dirname(dest), { recursive: true });
    const b64 = (await readFile(p, "utf8")).replace(/\s+/g, "");
    await writeFile(dest, Buffer.from(b64, "base64"));
    restored++;
    console.log(`decode ${rel}`);
  }
  if (restored > 0) console.log(`还原 ${restored} 个资源`);
}

if (import.meta.main) {
  const mode = process.argv[2];
  if (mode === "encode") await encodeAssets();
  else if (mode === "decode") await decodeAssets();
  else {
    console.error("用法: bun scripts/assets.mjs encode|decode");
    process.exit(1);
  }
}
