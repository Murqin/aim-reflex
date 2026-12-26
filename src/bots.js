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
/** Share of the normal speed that is left while crouching, as for a player. */
const CROUCH_PACE = 0.34;
/** Closer than this two bots would stand in each other. Covers and columns are much further apart. */
const SPOT_SIZE = 90;
const BOT_WEAPON = "weapon_ak47";

/** @type {Map<number, { behavior: any, velocity: {x: number, y: number}, progressAt: number, last: {x: number, y: number}, look?: string, isLow?: boolean, wantsLow?: boolean, respawnAt?: number, vanishAt?: number, protectedUntil?: number }>} */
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

/**
 * Scripts cannot make a bot crouch. The convar bot_force_duck can, but it means every living bot, and it is a latch: a bot that was up for one tick
 * of it stays down after it is switched off, until its pawn is reset. So it is only switched on until the right ones start to get down, which takes
 * a tick or two, and everyone else is reset before their crouch shows. A reset keeps place and speed, but not the health and the look.
 */
let duckPulse = 0;
const LONGEST_PULSE = 5;
const isGettingDown = (pawn) => pawn.IsDucking() || pawn.IsDucked();

function standUp(pawn, brain) {
    const health = pawn.GetHealth(), armor = pawn.GetArmor(), hasHelmet = pawn.HasHelmet();
    pawn.Reset();
    pawn.SetHealth(health);
    pawn.SetArmor(armor);
    pawn.SetHasHelmet(hasHelmet);
    if (brain.look) pawn.SetModel(brain.look);
    if (brain.protectedUntil !== undefined) paint(pawn, PROTECTED_COLOR);
    brain.isLow = false;
}

function changeStances() {
    let isPulseNeeded = false;
    for (const c of botControllers()) {
        const brain = brains.get(c.GetPlayerSlot()), pawn = c.GetPlayerPawn();
        if (!brain?.behavior || !pawn?.IsAlive() || !brain.isLow === !brain.wantsLow) continue;
        if (brain.wantsLow) isPulseNeeded = true;
        else standUp(pawn, brain);
    }
    if (!isPulseNeeded || duckPulse) return;
    duckPulse = 1;
    Console.SetConvar("bot_force_duck", true);
}

/** Ends the pulse once it has worked. Has to run in every tick, also in those in which the bots are paused. */
export function settleStances() {
    if (!duckPulse) return;
    const living = botControllers().map((c) => ({ brain: brains.get(c.GetPlayerSlot()), pawn: c.GetPlayerPawn() })).filter(({ brain, pawn }) => brain && pawn?.IsAlive());
    if (duckPulse++ < LONGEST_PULSE && living.some(({ brain, pawn }) => brain.wantsLow && !isGettingDown(pawn))) return;
    duckPulse = 0;
    Console.SetConvar("bot_force_duck", false);
    for (const { brain, pawn } of living) {
        if (brain.wantsLow) brain.isLow = isGettingDown(pawn);
        else standUp(pawn, brain);
    }
}

function deploy(controller, settings, now) {
    const pawn = controller.GetPlayerPawn();
    if (!(pawn instanceof CSPlayerPawn)) return;
    if (!pawn.IsAlive() || isGettingDown(pawn)) pawn.Reset();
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
    brains.set(controller.GetPlayerSlot(), { behavior, velocity: { x: 0, y: 0 }, progressAt: now, last: { x, y }, look, protectedUntil: protection ? now + protection : undefined });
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
        brain.wantsLow = goal.duck === true;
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
            const pace = Math.min(goal.duck ? speed * CROUCH_PACE : speed, d * 9);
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
    changeStances();
}
