// Weaves the carbon fibre behind the menu. It is partly transparent, so the blurred arena still colours it.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { random } from "./images.mjs";

const OUT = path.resolve(import.meta.dirname, "../../addon/content/panorama/images/custom_game/carbon.png");
/** A thread is `THREAD` pixels wide. The twill repeats every four threads; a larger picture keeps the filaments from repeating visibly. */
const THREAD = 8, SIZE = THREAD * 24;
const ALPHA = 0.88;

const rng = random(7);
/** Every thread is a bundle of filaments that catch the light differently. */
const filaments = Array.from({ length: SIZE * 2 }, () => rng.between(0.82, 1.12));

/** Brightness from 0 to 1. In a 2/2 twill each thread runs over two others and then under two, shifted by one per row. */
function weave(x, y) {
    const cx = Math.floor(x / THREAD), cy = Math.floor(y / THREAD), step = (cx + cy) % 4, isUpright = step < 2;
    const fx = (x % THREAD) / THREAD, fy = (y % THREAD) / THREAD;
    const along = ((isUpright ? step + fy : step - 2 + fx) + 0.5 / THREAD) / 2, across = isUpright ? fx : fy;
    // The thread bulges in the middle of its run and dives under its neighbours at both ends.
    const bulge = Math.sin(Math.PI * along) ** 0.8, edge = Math.min(1, Math.min(across + 0.1, 1 - across) * 5);
    return (isUpright ? 0.3 + 0.7 * bulge : 0.12 + 0.36 * bulge) * edge * filaments[isUpright ? x : SIZE + y];
}

const raw = Buffer.alloc((SIZE * 4 + 1) * SIZE);
for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
        const light = 3 + 56 * weave(x, y);
        raw.set([light, light, light * 1.04, ALPHA * 255].map(Math.round), y * (SIZE * 4 + 1) + 1 + x * 4);
    }

const chunk = (type, body) => {
    const b = Buffer.alloc(body.length + 12);
    b.writeUInt32BE(body.length, 0);
    b.write(type, 4, "latin1");
    body.copy(b, 8);
    b.writeUInt32BE(zlib.crc32(b.subarray(4, 8 + body.length)), 8 + body.length);
    return b;
};
const head = Buffer.alloc(13);
head.writeUInt32BE(SIZE, 0);
head.writeUInt32BE(SIZE, 4);
head.set([8, 6], 8);
fs.writeFileSync(OUT, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", zlib.deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]));
