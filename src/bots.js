import { Instance, Console, CSPlayerPawn } from "cs_script/point_script";
import { createBehavior } from "./behaviors.js";
import { isRaised } from "./covers.js";
import { CHOICES, choice, feedback } from "./settings.js";
import { castAgents, nextLook } from "./looks.js";

const ACCELERATION = 2200;
const RESPAWN_DELAY = 0.45;
const VANISH_TIME = 0.4;
const WARNING_COLOR = { r: 255, g: 138, b: 43 };
const PLAIN_COLOR = { r: 255, g: 255, b: 255, a: 255 };
/** Tinted, so a protected bot can be told from one that can be shot. See-through bots break up into specks at this distance. */
const PROTECTED_COLOR = { r: 90, g: 150, b: 255, a: 255 };
const blend = (from, to, t) => ({ r: Math.round(from.r + (to.r - from.r) * t), g: Math.round(from.g + (to.g - from.g) * t), b: Math.round(from.b + (to.b - from.b) * t), a: 255 });
const BOT_WEAPON = "weapon_ak47";

/** @type {Map<number, { behavior: any, velocity: {x: number, y: number}, progressAt: number, last: {x: number, y: number}, respawnAt?: number, vanishAt?: number, protectedUntil?: number }>} */
const brains = new Map();

export const botControllers = () => Instance.GetAllPlayerControllers().filter((c) => c.IsConnected() && c.IsBot());

export function setBotCount(count) {
    Console.ServerCommand(`bot_quota ${count}`);
}

/** New bots join the team on their own; the ones already here have to be moved. */
export function setBotTeam(settings) {
    const { enemy } = choice(settings, "team"), { value } = CHOICES.team.find((t) => t.id === enemy);
    Console.ServerCommand(`bot_join_team ${enemy.toUpperCase()}`);
    for (const c of botControllers()) if (c.GetTeamNumber() !== value) c.JoinTeam(value);
}

export const botPositions = () =>
    botControllers().map((c) => c.GetPlayerPawn()).filter((p) => p?.IsAlive()).map((p) => p.GetAbsOrigin());

/** The gun is a separate entity and would otherwise stay behind, floating, while its owner fades. */
function paint(pawn, color) {
    pawn.SetColor(color);
    pawn.GetActiveWeapon()?.SetColor(color);
}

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
    pawn.SetModel(nextLook(choice(settings, "team").enemy));
    pawn.DestroyWeapons();
    pawn.GiveNamedItem(BOT_WEAPON, true);
    const protection = choice(settings, "protection").value;
    paint(pawn, protection ? PROTECTED_COLOR : PLAIN_COLOR);
    pawn.SetHealth(100);
    pawn.SetArmor(settings.armor ? 100 : 0);
    pawn.SetHasHelmet(settings.armor);
    const { x, y } = behavior.spawn;
    pawn.Teleport({ position: { x, y, z: 2 }, velocity: { x: 0, y: 0, z: 0 } });
    brains.set(controller.GetPlayerSlot(), { behavior, velocity: { x: 0, y: 0 }, progressAt: now, last: { x, y }, protectedUntil: protection ? now + protection : undefined });
}

/** Picks who appears from now on. Bots that are already on the court keep their look until they come back. */
export const castBots = (settings) => castAgents(choice(settings, "team").enemy, settings.look, settings.bots);

export function redeployBots(settings, now) {
    brains.clear();
    castBots(settings);
    for (const c of botControllers()) deploy(c, settings, now);
}

export function onBotKilled(controller, now) {
    brains.set(controller.GetPlayerSlot(), { behavior: undefined, velocity: { x: 0, y: 0 }, progressAt: now, last: { x: 0, y: 0 }, respawnAt: now + RESPAWN_DELAY });
}

/** A bot that already reached the player is gone, so hitting its fading body must not count. One that has just appeared can be protected. */
export function isUntouchable(controller) {
    const brain = brains.get(controller.GetPlayerSlot());
    return brain?.vanishAt !== undefined || brain?.protectedUntil !== undefined;
}

/** Every bot that can be shot right now, by player slot. */
export function liveTargets() {
    const out = new Map();
    for (const c of botControllers()) {
        const pawn = c.GetPlayerPawn();
        if (pawn?.IsAlive() && brains.get(c.GetPlayerSlot())?.behavior && !isUntouchable(c)) out.set(c.GetPlayerSlot(), pawn);
    }
    return out;
}

export const forgetBot = (slot) => brains.delete(slot);

/** Drives every bot for one tick. `onBreach` gets the pawn of a bot that reaches the platform; in zen it has to remove the bot itself. */
export function updateBots(settings, now, dt, onBreach) {
    const speed = choice(settings, "speed").value, { isCalm } = feedback(settings);
    for (const controller of botControllers()) {
        const pawn = controller.GetPlayerPawn();
        if (!pawn || controller.GetTeamNumber() < 2) continue;
        const brain = brains.get(controller.GetPlayerSlot());
        // A side can have its spawn points on the platform, so whoever just joined must not wait there next to the player.
        if (!brain) {
            deploy(controller, settings, now);
            continue;
        }
        if (brain.respawnAt === undefined && !pawn.IsAlive()) {
            onBotKilled(controller, now);
            continue;
        }
        if (brain.respawnAt !== undefined) {
            if (now >= brain.respawnAt) deploy(controller, settings, now);
            continue;
        }

        if (brain.vanishAt !== undefined) {
            const left = (brain.vanishAt - now) / VANISH_TIME;
            if (left <= 0) deploy(controller, settings, now);
            else paint(pawn, { ...(isCalm ? PLAIN_COLOR : WARNING_COLOR), a: Math.round(255 * left) });
            continue;
        }

        if (now >= brain.protectedUntil) {
            brain.protectedUntil = undefined;
            paint(pawn, PLAIN_COLOR);
        }

        const position = pawn.GetAbsOrigin();
        const goal = brain.behavior.step(position, now);
        if (goal.breached) {
            onBreach(pawn);
            if (!isCalm) brain.vanishAt = now + VANISH_TIME;
            continue;
        }
        // Tinted rather than outlined: Glow() has no visible effect on player models.
        if (goal.danger && !isCalm) paint(pawn, blend(PLAIN_COLOR, WARNING_COLOR, goal.danger));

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
