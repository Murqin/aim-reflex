import { Entities } from "cs_script/point_script";
import { COVERS } from "./layout.js";

/** Empty until the first command: after a script reload the covers may be in either position. */
const raised = new Map();
let nextShuffle = 0;

export const isRaised = (name) => raised.get(name) !== false;

function setRaised(name, up) {
    if (raised.get(name) === up) return;
    raised.set(name, up);
    Entities.FireInput({ name, input: up ? "Close" : "Open" });
}

export function setCovers(mode) {
    for (const c of COVERS) setRaised(c.name, mode !== "off");
    nextShuffle = 0;
}

/** Dynamic mode: every few seconds one cover changes state, keeping at least half of them raised. */
export function updateCovers(mode, now, occupied) {
    if (mode !== "dynamic" || now < nextShuffle) return;
    nextShuffle = now + 0.6 + Math.random() * 1.2;
    const cover = COVERS[Math.floor(Math.random() * COVERS.length)];
    const up = !isRaised(cover.name);
    const count = COVERS.filter((c) => isRaised(c.name)).length;
    if (!up && count <= COVERS.length / 2) return;
    // Raising a cover under a bot would launch it into the air.
    if (up && occupied.some((p) => Math.hypot(p.x - cover.x, p.y - cover.y) < 90)) return;
    setRaised(cover.name, up);
}
