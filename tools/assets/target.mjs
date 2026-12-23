// Makes the ball of the hidden grid mode. The script scales and colours it.
import fs from "node:fs";
import path from "node:path";

const MODELS = path.resolve(import.meta.dirname, "../../addon/content/models/aim_reflex");
/** Same as TARGET_RADIUS in src/targets.js. */
const RADIUS = 10, RINGS = 20, SEGMENTS = 40;

const lines = [], f = (v) => v.toFixed(4);
for (let r = 0; r <= RINGS; r++) {
    for (let s = 0; s <= SEGMENTS; s++) {
        const down = (r / RINGS) * Math.PI, around = (s / SEGMENTS) * 2 * Math.PI;
        // The importer reads OBJ files as Y-up.
        const n = [Math.sin(down) * Math.cos(around), Math.cos(down), -Math.sin(down) * Math.sin(around)];
        lines.push(`v ${n.map((c) => f(c * RADIUS)).join(" ")}`, `vt ${f(s / SEGMENTS)} ${f(1 - r / RINGS)}`, `vn ${n.map(f).join(" ")}`);
    }
}
lines.push("usemtl target");
const at = (r, s) => r * (SEGMENTS + 1) + s + 1, corner = (i) => `${i}/${i}/${i}`;
for (let r = 0; r < RINGS; r++) {
    for (let s = 0; s < SEGMENTS; s++) {
        const [a, b, c, d] = [at(r, s), at(r + 1, s), at(r + 1, s + 1), at(r, s + 1)];
        // At the poles two corners coincide, which would leave a face without an area.
        if (r < RINGS - 1) lines.push(`f ${[a, b, c].map(corner).join(" ")}`);
        if (r > 0) lines.push(`f ${[a, c, d].map(corner).join(" ")}`);
    }
}
fs.writeFileSync(`${MODELS}/target.obj`, lines.join("\n") + "\n");

const petal = fs.readFileSync(`${MODELS}/petal.vmdl`, "utf8");
fs.writeFileSync(`${MODELS}/target.vmdl`, petal
    .replace(/(remaps =\s*\[)[^\]]*/, '$1\n\t\t\t\t\t\t\t{ from = "target.vmat" to = "materials/aim_reflex/target.vmat" },\n\t\t\t\t\t\t')
    .replaceAll('"petal"', '"target"').replace("petal.obj", "target.obj")
    .replace('"static_prop_model"', '"animated_model"').replace('"prop_static"', '"prop_dynamic"'));
