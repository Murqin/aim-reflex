import fs from "node:fs";
import path from "node:path";

/** Small seeded generator: generated assets must come out identical on every build. */
export function random(seed) {
    let state = seed;
    const next = () => (state = (state * 16807) % 2147483647) / 2147483647;
    next();
    return { next, between: (a, b) => a + next() * (b - a), pick: (list) => list[Math.floor(next() * list.length)] };
}

/** RGBA canvas that draws at twice the size and is averaged down on save, which antialiases every edge. */
export function canvas(size, background) {
    const n = size * 2, color = new Float32Array(n * n * 3), alpha = new Float32Array(n * n);
    for (let i = 0; i < n * n; i++) color.set(background, i * 3);
    return {
        size,
        /** Calls `shade(dx, dy)` around a point; it returns [r, g, b], optionally with an opacity from 0 to 1, or undefined. Coordinates are in final pixels. */
        stamp(cx, cy, radius, shade) {
            const x0 = Math.max(0, Math.floor((cx - radius) * 2)), x1 = Math.min(n - 1, Math.ceil((cx + radius) * 2));
            const y0 = Math.max(0, Math.floor((cy - radius) * 2)), y1 = Math.min(n - 1, Math.ceil((cy + radius) * 2));
            for (let y = y0; y <= y1; y++)
                for (let x = x0; x <= x1; x++) {
                    const c = shade(x / 2 - cx, y / 2 - cy);
                    if (!c) continue;
                    color.set(c.slice(0, 3), (y * n + x) * 3);
                    alpha[y * n + x] = c[3] ?? 1;
                }
        },
        /** Colour and cutout go to separate files because the material system reads them as separate inputs. */
        save(file) {
            const write = (suffix, pixel) => {
                const out = Buffer.alloc(18 + size * size * 3);
                out[2] = 2;
                out.writeUInt16LE(size, 12);
                out.writeUInt16LE(size, 14);
                out[16] = 24;
                out[17] = 0x20;
                for (let y = 0; y < size; y++)
                    for (let x = 0; x < size; x++) {
                        const corners = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([i, j]) => (y * 2 + j) * n + x * 2 + i);
                        for (let c = 0; c < 3; c++) out[18 + (y * size + x) * 3 + c] = Math.max(0, Math.min(255, corners.reduce((sum, p) => sum + pixel(p, 2 - c), 0) / 4));
                    }
                fs.writeFileSync(`${file}_${suffix}.tga`, out);
            };
            fs.mkdirSync(path.dirname(file), { recursive: true });
            write("color", (p, c) => color[p * 3 + c]);
            write("trans", (p) => alpha[p] * 255);
        },
    };
}
