import { Instance, Entities } from "cs_script/point_script";
import { cellPosition, pickCell, findHit } from "./grid.js";
import { choice } from "./settings.js";
import { targetHex } from "./accent.js";
import { hexToColor } from "./tint.js";

const TARGET_MODEL = "models/aim_reflex/target.vmdl", TARGET_NAME = "grid_target";
/** Radius of the sphere in the model file. */
const TARGET_RADIUS = 10;

let sphere;
/** @type {{ entity: any, cell: number, since: number }[]} */
let targets = [];

export function clearGrid() {
    // By name, because after a script reload the ones of the script before are still there.
    for (const entity of Entities.FindByName(TARGET_NAME)) entity.Remove();
    targets = [];
}

export function paintGrid(settings) {
    for (const { entity } of targets) entity.SetColor({ ...hexToColor(targetHex(settings)), a: 255 });
}

/** Puts up the targets as soon as their model is loaded. */
export function keepGrid(settings, now) {
    if (targets.length) return;
    if (sphere === undefined) sphere = Instance.Precache({ resources: [TARGET_MODEL] }) ?? null;
    if (!sphere?.IsLoadedForAll()) return;
    const side = choice(settings, "grid").value, cells = [];
    while (cells.length < settings.gridTargets) cells.push(pickCell(cells, side));
    const entities = Entities.Spawn(cells.map((cell) => ({ classname: "prop_dynamic", targetname: TARGET_NAME, model: TARGET_MODEL, origin: cellPosition(cell, side), solid: 0, disableshadows: 1 })));
    targets = entities.map((entity, i) => ({ entity, cell: cells[i], since: now }));
    for (const { entity } of targets) entity.SetModelScale(choice(settings, "ball").value / TARGET_RADIUS);
    paintGrid(settings);
}

export const gridPositions = (settings) => targets.map((t) => cellPosition(t.cell, choice(settings, "grid").value));

/** Moves the target that was hit to another free cell and returns the moment it had appeared, or undefined after a miss. */
export function shootGrid(settings, eye, impact, now) {
    const hit = targets[findHit({ eye, impact, centers: gridPositions(settings), radius: choice(settings, "ball").value })];
    if (!hit) return undefined;
    const { since } = hit, side = choice(settings, "grid").value;
    hit.cell = pickCell(targets.map((t) => t.cell), side);
    hit.since = now;
    hit.entity.Teleport({ position: cellPosition(hit.cell, side) });
    return since;
}
