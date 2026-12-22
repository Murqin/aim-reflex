import { Instance } from "cs_script/point_script";

const HALF_VIEW = 50;
const CHEST_DROP = 20;

/** Slot of each bot the player can currently see, with the moment it came into view. */
const exposures = new Map();

const isOpen = (start, end) => Instance.TraceLine({ start, end, ignorePlayers: true }).fraction > 0.99;

function canSee(viewer, target) {
    const eye = viewer.GetEyePosition(), head = target.GetEyePosition();
    const bearing = (Math.atan2(head.y - eye.y, head.x - eye.x) * 180) / Math.PI;
    const offset = Math.abs(((bearing - viewer.GetEyeAngles().yaw + 540) % 360) - 180);
    return offset < HALF_VIEW && (isOpen(eye, head) || isOpen(eye, { ...head, z: head.z - CHEST_DROP }));
}

/** `targets` maps a slot to the pawn of every bot that can be shot right now. */
export function updateSight(viewer, targets, now) {
    for (const slot of exposures.keys()) if (!targets.has(slot)) exposures.delete(slot);
    for (const [slot, pawn] of targets) {
        if (!canSee(viewer, pawn)) exposures.delete(slot);
        else if (!exposures.has(slot)) exposures.set(slot, now);
    }
}

export const isSighted = (slot) => exposures.has(slot);

/** Moment the bot came into view. Answers once per appearance, so only the first hit counts as a reaction. */
export function takeExposure(slot) {
    const since = exposures.get(slot);
    if (since !== undefined) exposures.set(slot, undefined);
    return since;
}
