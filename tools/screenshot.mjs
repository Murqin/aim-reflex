import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const CS2 = process.env.CS2_PATH ?? "C:/Program Files (x86)/Steam/steamapps/common/Counter-Strike Global Offensive";
/** The published map writes elsewhere than the local addon, hence the override. */
const DIR = process.env.SHOT_DIR ?? `${CS2}/game/csgo_addons/aim_reflex_modern/screenshots`;
const pending = () => (fs.existsSync(DIR) ? fs.readdirSync(DIR).filter((f) => f.endsWith(".tga")) : []);

/** Call before issuing the engine command: leftovers would be mistaken for the new screenshot. */
export function discardScreenshots() {
    for (const f of pending()) fs.unlinkSync(`${DIR}/${f}`);
}

/** Waits for the TGA written by the engine `screenshot` command and stores it, scaled down, as PNG. */
export async function collectScreenshot(out, scale) {
    let file;
    for (let i = 0; i < 50 && !file; i++) {
        await new Promise((r) => setTimeout(r, 100));
        [file] = pending();
    }
    if (!file) throw new Error("The game did not write a screenshot.");
    await new Promise((r) => setTimeout(r, 200));

    const tga = fs.readFileSync(`${DIR}/${file}`);
    fs.unlinkSync(`${DIR}/${file}`);
    const w = tga.readUInt16LE(12), h = tga.readUInt16LE(14), bpp = tga[16] / 8, topDown = tga[17] & 0x20;
    const data = 18 + tga[0], W = Math.floor(w / scale), H = Math.floor(h / scale);
    const raw = Buffer.alloc((W * 3 + 1) * H);
    for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
            const sum = [0, 0, 0];
            for (let j = 0; j < scale; j++) {
                const row = topDown ? y * scale + j : h - 1 - (y * scale + j);
                for (let i = 0; i < scale; i++) {
                    const p = data + (row * w + x * scale + i) * bpp;
                    for (let c = 0; c < 3; c++) sum[c] += tga[p + 2 - c];
                }
            }
            for (let c = 0; c < 3; c++) raw[y * (W * 3 + 1) + 1 + x * 3 + c] = sum[c] / (scale * scale);
        }
    }
    const chunk = (type, body) => {
        const b = Buffer.alloc(body.length + 12);
        b.writeUInt32BE(body.length, 0);
        b.write(type, 4, "latin1");
        body.copy(b, 8);
        b.writeUInt32BE(zlib.crc32(b.subarray(4, 8 + body.length)), 8 + body.length);
        return b;
    };
    const head = Buffer.from([0, 0, 0, 0, 0, 0, 0, 0, 8, 2, 0, 0, 0]);
    head.writeUInt32BE(W, 0);
    head.writeUInt32BE(H, 4);
    fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
    fs.writeFileSync(out, Buffer.concat([
        Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0)),
    ]));
}
