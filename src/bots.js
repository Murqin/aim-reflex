import { Instance, Console, CSGearSlot, CSPlayerPawn } from "cs_script/point_script";
import { createBehavior } from "./behaviors.js";
import { isRaised } from "./covers.js";
import { CHOICES, choice, feedback } from "./settings.js";
import { castAgents, nextLook } from "./looks.js";
import { isStuck, newTrack, walk } from "./motion.js";

const RESPAWN_DELAY = 0.45;
const VANISH_TIME = 0.4;
const WARNING_COLOR = { r: 255, g: 138, b: 43 };
const PLAIN_COLOR = { r: 255, g: 255, b: 255, a: 255 };
/** Tinted, so a protected bot can be told from one that can be shot. See-through bots break up into specks at this distance. */
const PROTECTED_COLOR = { r: 90, g: 150, b: 255, a: 255 };
const blend = (from, to, t) => ({ r: Math.round(from.r + (to.r - from.r) * t), g: Math.round(from.g + (to.g - from.g) * t), b: Math.round(from.b + (to.b - from.b) * t), a: 255 });
/** Share of the normal speed that is left while crouching, as for a player. */
const CROUCH_PACE = 0.34;
/** Closer than this two bots would stand in each other. Covers and columns are much further apart. */
const SPOT_SIZE = 90;
const BOT_WEAPON = "weapon_ak47";

/** @type {Map<number, { behavior: any, velocity: {x: number, y: number}, track: any, look?: string, respawnAt?: number, vanishAt?: number, protectedUntil?: number }>} */
const brains = new Map();

const SPECTATORS = 1;
const allBots = () => Instance.GetAllPlayerControllers().filter((c) => c.IsConnected() && c.IsBot());
/** The bots that take part. The others wait among the spectators, see seatBots. */
export const botControllers = () => allBots().filter((c) => c.GetTeamNumber() > SPECTATORS);

/**
 * Seats `count` bots in the team opposite the player. New ones join it on their own, the ones already here have to be moved.
 * Nobody is ever kicked: the engine keeps counting bots that were kicked out of a team, and after ten of them it is full for good.
 */
export function seatBots(settings, count) {
    const { enemy } = choice(settings, "team"), { value } = CHOICES.team.find((t) => t.id === enemy), bots = allBots();
    Console.ServerCommand(`bot_join_team ${enemy.toUpperCase()}`);
    bots.forEach((c, i) => {
        const team = i < count ? value : SPECTATORS;
        if (c.GetTeamNumber() !== team) c.JoinTeam(team);
    });
    Console.ServerCommand(`bot_quota ${Math.max(count, bots.length)}`);
}

export const botPositions = () =>
    botControllers().map((c) => c.GetPlayerPawn()).filter((p) => p?.IsAlive()).map((p) => p.GetAbsOrigin());

/** The gun is a separate entity and would otherwise stay behind, floating, while its owner fades. */
function paint(pawn, color) {
    pawn.SetColor(color);
    pawn.GetActiveWeapon()?.SetColor(color);
}

/**
 * Scripts cannot make a bot crouch, but its behaviour tree can (scripts/ai/aim_reflex.kv3). The tree cannot ask the script either, only look at the bot:
 * whoever carries a pistol gets down. It is never drawn, so nobody sees it.
 */
const SIGNAL = "weapon_glock";
function setStance(pawn, isLow) {
    const signal = pawn.FindWeaponBySlot(CSGearSlot.PISTOL);
    if (isLow && !signal) pawn.GiveNamedItem(SIGNAL, false);
    if (!isLow && signal) pawn.DestroyWeapon(signal);
}

function deploy(controller, settings, now) {
    const pawn = controller.GetPlayerPawn();
    if (!(pawn instanceof CSPlayerPawn)) return;
    if (!pawn.IsAlive()) pawn.Reset();
    const taken = [...brains.values()].map((b) => b.behavior?.spot).filter(Boolean);
    const behavior = createBehavior(settings.movement, {
        sector: settings.sector,
        isRaised,
        isTaken: (spot) => taken.some((t) => Math.hypot(t.x - spot.x, t.y - spot.y) < SPOT_SIZE),
    });
    const look = nextLook(choice(settings, "team").enemy);
    pawn.SetModel(look);
    pawn.DestroyWeapons();
    pawn.GiveNamedItem(BOT_WEAPON, true);
    const protection = choice(settings, "protection").value;
    paint(pawn, protection ? PROTECTED_COLOR : PLAIN_COLOR);
    pawn.SetHealth(100);
    pawn.SetArmor(settings.armor ? 100 : 0);
    pawn.SetHasHelmet(settings.armor);
    const { x, y } = behavior.spawn;
    pawn.Teleport({ position: { x, y, z: 2 }, velocity: { x: 0, y: 0, z: 0 } });
    brains.set(controller.GetPlayerSlot(), { behavior, velocity: { x: 0, y: 0 }, track: newTrack({ x, y }, now), look, protectedUntil: protection ? now + protection : undefined });
}

/** Picks who appears from now on. Bots that are already on the court keep their look until they come back. */
export const castBots = (settings) => castAgents(choice(settings, "team").enemy, settings.look, settings.bots);

export function redeployBots(settings, now) {
    brains.clear();
    castBots(settings);
    for (const c of botControllers()) deploy(c, settings, now);
}

export function onBotKilled(controller, now) {
    brains.set(controller.GetPlayerSlot(), { behavior: undefined, velocity: { x: 0, y: 0 }, track: undefined, respawnAt: now + RESPAWN_DELAY });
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
        const isLow = pawn.IsDucking() || pawn.IsDucked(), goal = brain.behavior.step(position, now, isLow);
        setStance(pawn, goal.duck === true);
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
            const pace = Math.min(isLow ? speed * CROUCH_PACE : speed, d * 9);
            if (d > 1) wanted = { x: (dx / d) * pace, y: (dy / d) * pace };
        }
        brain.velocity = walk(brain.velocity, wanted, dt);
        pawn.Move({ velocity: { ...brain.velocity, z: pawn.GetAbsVelocity().z } });

        const yaw = (Math.atan2(-position.y, -position.x) * 180) / Math.PI;
        pawn.SetEyeAngles({ pitch: 0, yaw, roll: 0 });

        if (isStuck(brain.track, position, goal.stop === true, now)) deploy(controller, settings, now);
    }
}

/** Has to run in every tick in which updateBots does not. Their own AI is off, but whoever is moving would slide on, a rushing bot even up to the rim. */
export function holdBots() {
    for (const c of botControllers()) {
        const pawn = c.GetPlayerPawn();
        if (pawn?.IsAlive()) pawn.Move({ velocity: { x: 0, y: 0, z: pawn.GetAbsVelocity().z } });
    }
}
