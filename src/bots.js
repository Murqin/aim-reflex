import { Instance, Console, CSPlayerPawn } from "cs_script/point_script";
import { createBehavior } from "./behaviors.js";
import { isRaised } from "./covers.js";
import { choice } from "./settings.js";

const ACCELERATION = 2200;
const RESPAWN_DELAY = 0.45;
const BOT_WEAPON = "weapon_ak47";

/** @type {Map<number, { behavior: any, velocity: {x: number, y: number}, progressAt: number, last: {x: number, y: number}, respawnAt?: number }>} */
const brains = new Map();

export const botControllers = () => Instance.GetAllPlayerControllers().filter((c) => c.IsConnected() && c.IsBot());

export function setBotCount(count) {
    Console.ServerCommand(`bot_quota ${count}`);
}

export const botPositions = () =>
    botControllers().map((c) => c.GetPlayerPawn()).filter((p) => p?.IsAlive()).map((p) => p.GetAbsOrigin());

function deploy(controller, settings, now) {
    const pawn = controller.GetPlayerPawn();
    if (!(pawn instanceof CSPlayerPawn)) return;
    if (!pawn.IsAlive()) pawn.Reset();
    const taken = [...brains.values()].map((b) => b.behavior?.spot).filter(Boolean);
    const behavior = createBehavior(settings.movement, {
        sector: settings.sector,
        isRaised,
        isTaken: (spot) => taken.some((t) => t.x === spot.x && t.y === spot.y),
    });
    pawn.DestroyWeapons();
    pawn.GiveNamedItem(BOT_WEAPON, true);
    pawn.SetHealth(100);
    pawn.SetArmor(settings.armor ? 100 : 0);
    pawn.SetHasHelmet(settings.armor);
    const { x, y } = behavior.spawn;
    pawn.Teleport({ position: { x, y, z: 2 }, velocity: { x: 0, y: 0, z: 0 } });
    brains.set(controller.GetPlayerSlot(), { behavior, velocity: { x: 0, y: 0 }, progressAt: now, last: { x, y } });
}

export function redeployBots(settings, now) {
    brains.clear();
    for (const c of botControllers()) deploy(c, settings, now);
}

export function onBotKilled(controller, now) {
    brains.set(controller.GetPlayerSlot(), { behavior: undefined, velocity: { x: 0, y: 0 }, progressAt: now, last: { x: 0, y: 0 }, respawnAt: now + RESPAWN_DELAY });
}

export const forgetBot = (slot) => brains.delete(slot);

/** Drives every bot for one tick. `onBreach` runs when a bot reaches the platform. */
export function updateBots(settings, now, dt, onBreach) {
    const speed = choice(settings, "speed").value;
    for (const controller of botControllers()) {
        const pawn = controller.GetPlayerPawn();
        if (!pawn || controller.GetTeamNumber() < 2) continue;
        const brain = brains.get(controller.GetPlayerSlot());
        if (!brain || (brain.respawnAt === undefined && !pawn.IsAlive())) {
            onBotKilled(controller, now);
            continue;
        }
        if (brain.respawnAt !== undefined) {
            if (now >= brain.respawnAt) deploy(controller, settings, now);
            continue;
        }

        const position = pawn.GetAbsOrigin();
        const goal = brain.behavior.step(position, now);
        if (goal.breached) {
            onBreach();
            deploy(controller, settings, now);
            continue;
        }

        let wanted = { x: 0, y: 0 };
        if (!goal.stop) {
            const dx = goal.x - position.x, dy = goal.y - position.y, d = Math.hypot(dx, dy);
            // Ease into the target so a peek ends on its mark instead of orbiting it.
            const pace = Math.min(speed, d * 9);
            if (d > 1) wanted = { x: (dx / d) * pace, y: (dy / d) * pace };
        }
        const change = { x: wanted.x - brain.velocity.x, y: wanted.y - brain.velocity.y };
        const step = Math.min(1, (ACCELERATION * dt) / (Math.hypot(change.x, change.y) || 1));
        brain.velocity.x += change.x * step;
        brain.velocity.y += change.y * step;
        pawn.Move({ velocity: { ...brain.velocity, z: pawn.GetAbsVelocity().z } });

        const yaw = (Math.atan2(-position.y, -position.x) * 180) / Math.PI;
        pawn.SetEyeAngles({ pitch: 0, yaw, roll: 0 });

        if (goal.stop || Math.hypot(position.x - brain.last.x, position.y - brain.last.y) > 20) {
            brain.last = { x: position.x, y: position.y };
            brain.progressAt = now;
        } else if (now - brain.progressAt > 2) {
            deploy(controller, settings, now);
        }
    }
}
