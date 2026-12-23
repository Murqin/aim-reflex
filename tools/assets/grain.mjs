// Draws the matt black surface of the menu: a soft gradient with a fine grain, which keeps it from looking like an empty rectangle.
// It is opaque on purpose. The game blends faint transparent specks much brighter than they are drawn.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { random } from "./images.mjs";

const OUT = path.resolve(import.meta.dirname, "../../addon/content/panorama/images/custom_game/grain.png");
/** As high as the menu, and repeated sideways. */
const WIDTH = 256, HEIGHT = 860;
const TOP = 33, BOTTOM = 27, GRAIN = 3.5;

const rng = random(7), raw = Buffer.alloc((WIDTH * 3 + 1) * HEIGHT);
for (let y = 0; y < HEIGHT; y++)
    for (let x = 0; x < WIDTH; x++) {
        const light = TOP + (BOTTOM - TOP) * (y / HEIGHT) + rng.between(-GRAIN, GRAIN);
        raw.set([light, light * 0.985, light * 0.97].map(Math.round), y * (WIDTH * 3 + 1) + 1 + x * 3);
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
head.writeUInt32BE(WIDTH, 0);
head.writeUInt32BE(HEIGHT, 4);
head.set([8, 2], 8);
fs.writeFileSync(OUT, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", zlib.deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]));
