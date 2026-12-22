// Paints the energy-wall texture shown when the player reaches the edge of the platform.
import path from "node:path";
import { canvas } from "./images.mjs";

const SIZE = 256, sheet = canvas(SIZE, [255, 255, 255]);
sheet.stamp(SIZE / 2, SIZE / 2, SIZE, (dx, dy) => {
    const x = dx + SIZE / 2, height = 1 - (dy + SIZE / 2) / SIZE;
    const stripe = ((x + height * SIZE) / 32) % 1 < 0.5 ? 1 : 0.35;
    // Standing at the edge, only the part around eye level is on screen, so that part stays faint but never disappears.
    const veil = 0.19 * stripe * Math.min(1, Math.max(0, (0.98 - height) / 0.25)), glow = 0.4 * Math.max(0, 1 - height) ** 2.4;
    return [255, 255, 255, height < 0.03 ? 1 : Math.min(1, veil + glow)];
});
sheet.save(path.resolve(import.meta.dirname, "../../addon/content/materials/aim_reflex/edge"));
