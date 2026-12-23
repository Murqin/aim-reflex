import { Entities } from "cs_script/point_script";
import { PLATFORM, EDGE_PANELS, hullReach } from "./layout.js";

/** The barrier starts to glow this far from the point where the player is stopped. */
const NOTICE = 34;
const EDGE_COLOR = { r: 255, g: 138, b: 43 };

let panels = [], alphas = [], placedAt;

function findPanels() {
    if (panels.length && panels.every((p) => p.IsValid())) return;
    panels = EDGE_PANELS.map(({ name }) => Entities.FindByName(name)[0]).filter(Boolean);
    alphas = panels.map(() => -1);
    placedAt = PLATFORM.height;
}

/** Fades in the side of the invisible wall the player is walking into, so being stopped never feels like a bug. */
export function updateEdge(position, height, isHidden) {
    findPanels();
    if (panels.length !== EDGE_PANELS.length) return;
    if (placedAt !== height) {
        placedAt = height;
        for (const p of panels) p.Teleport({ position: { ...p.GetAbsOrigin(), z: height } });
    }
    EDGE_PANELS.forEach((side, i) => {
        const gap = PLATFORM.clip - hullReach(side) - (position.x * side.nx + position.y * side.ny);
        // Rounded so standing still sends nothing over the network.
        const alpha = isHidden ? 0 : Math.round(Math.min(1, Math.max(0, 1 - gap / NOTICE)) * 16) * 15;
        if (alpha === alphas[i]) return;
        alphas[i] = alpha;
        panels[i].SetColor({ ...EDGE_COLOR, a: alpha });
    });
}
