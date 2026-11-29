// Builds public/explore/qxp-agent-workflow-pack.zip from public/explore/pack/.
//   node scripts/build-pack.mjs
// Deterministic: sorted entries, fixed timestamp, DEFLATE via node:zlib — the
// same input always yields byte-identical output (no extra dependencies).
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { deflateRawSync } from "node:zlib";

const ROOT = new URL("..", import.meta.url).pathname;
const SRC = join(ROOT, "public/explore/pack");
const OUT = join(ROOT, "public/explore/qxp-agent-workflow-pack.zip");
const PREFIX = "qxp-agent-workflow-pack/";

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

const walk = (dir) =>
  readdirSync(dir)
    .sort()
    .flatMap((n) => (statSync(join(dir, n)).isDirectory() ? walk(join(dir, n)) : [join(dir, n)]));

// 2026-11-29 00:00:00 in MS-DOS date/time
const DOS_TIME = 0;
const DOS_DATE = ((2026 - 1980) << 9) | (11 << 5) | 29;

const local = [];
const central = [];
let offset = 0;
for (const file of walk(SRC)) {
  const name = Buffer.from(PREFIX + relative(SRC, file).split(sep).join("/"), "utf8");
  const data = readFileSync(file);
  const comp = deflateRawSync(data, { level: 9 });
  const crc = crc32(data);
  const lh = Buffer.alloc(30);
  lh.writeUInt32LE(0x04034b50, 0);
  lh.writeUInt16LE(20, 4);
  lh.writeUInt16LE(0x0800, 6); // UTF-8 names
  lh.writeUInt16LE(8, 8);
  lh.writeUInt16LE(DOS_TIME, 10);
  lh.writeUInt16LE(DOS_DATE, 12);
  lh.writeUInt32LE(crc, 14);
  lh.writeUInt32LE(comp.length, 18);
  lh.writeUInt32LE(data.length, 22);
  lh.writeUInt16LE(name.length, 26);
  lh.writeUInt16LE(0, 28);
  local.push(lh, name, comp);
  const ch = Buffer.alloc(46);
  ch.writeUInt32LE(0x02014b50, 0);
  ch.writeUInt16LE(0x0314, 4); // made by: unix, 2.0
  ch.writeUInt16LE(20, 6);
  ch.writeUInt16LE(0x0800, 8);
  ch.writeUInt16LE(8, 10);
  ch.writeUInt16LE(DOS_TIME, 12);
  ch.writeUInt16LE(DOS_DATE, 14);
  ch.writeUInt32LE(crc, 16);
  ch.writeUInt32LE(comp.length, 20);
  ch.writeUInt32LE(data.length, 24);
  ch.writeUInt16LE(name.length, 28);
  ch.writeUInt32LE((0o100644 << 16) >>> 0, 38); // -rw-r--r--
  ch.writeUInt32LE(offset, 42);
  central.push(ch, name);
  offset += lh.length + name.length + comp.length;
}
const cd = Buffer.concat(central);
const end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0);
end.writeUInt16LE(central.length / 2, 8);
end.writeUInt16LE(central.length / 2, 10);
end.writeUInt32LE(cd.length, 12);
end.writeUInt32LE(offset, 16);
const zip = Buffer.concat([...local, cd, end]);
writeFileSync(OUT, zip);

// Cache-bust the download link with the zip's own hash, so a CDN can never
// keep serving an older pack under the same URL.
const v = createHash("sha256").update(zip).digest("hex").slice(0, 10);
const PAGE = join(ROOT, "explore/index.html");
const html = readFileSync(PAGE, "utf8");
const next = html.replace(/\/explore\/qxp-agent-workflow-pack\.zip(\?v=[0-9a-f]+)?"/g, `/explore/qxp-agent-workflow-pack.zip?v=${v}"`);
if (next !== html) writeFileSync(PAGE, next);
console.log(`${relative(ROOT, OUT)}: ${central.length / 2} files, link ?v=${v}`);
