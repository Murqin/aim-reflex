import { Instance, Console, Entities, CSDamageTypes, CSGearSlot, CSHitGroup, CSInputs, CSPlayerPawn } from "cs_script/point_script";
import { PLATFORM } from "./layout.js";
import { sanitize, applyButton, bestKey, choice, knife, feedback, limits, goalTitle, COSMETIC, ATMOSPHERES, PAGES } from "./settings.js";
import { createStats, recordShot, settleShot, recordHit, recordKill, recordReaction, breakStreak, summarize, formatTime } from "./stats.js";
import { killPoints, applyPoints, penalizeEscape, chargeShot, refundShot } from "./score.js";
import { setBotCount, updateBots, redeployBots, onBotKilled, isVanishing, forgetBot, botPositions, liveTargets } from "./bots.js";
import { updateSight, takeExposure, isSighted } from "./sight.js";
import { addRun } from "./history.js";
import { classifyMiss } from "./misses.js";
import { STAGES, stageAt, stageTimeLeft } from "./warmup.js";
import { paintScene } from "./scene.js";
import { typeHex, isHex, hexFromChat } from "./tint.js";
import { ADDON } from "./release.js";
import { setPlatform, standingHeight, lowestHeight } from "./platform.js";
import { updateEdge } from "./edge.js";
import { setCovers, updateCovers } from "./covers.js";
import { isLayout, forgetScreen, showMenu, showPage, showResults, isMenuOpen, isResultsOpen, drawSettings, drawStats, drawResults, drawHistory, showPoints, showBanner, updateNotes, drawKeys, drawStages, drawHex } from "./ui.js";

const TEAM_PLAYER = 3;
const SERVER_RULES = {
    mp_ignore_round_win_conditions: 1, mp_freezetime: 0, mp_team_intro_time: 0, mp_roundtime: 60, mp_autoteambalance: 0, mp_limitteams: 0,
    mp_autokick: 0, mp_solid_teammates: 0, mp_death_drop_gun: 0, mp_death_drop_grenade: 0, mp_buytime: 0, mp_playercashawards: 0,
    mp_teamcashawards: 0, mp_maxmoney: 0, mp_startmoney: 0, mp_warmup_pausetimer: 0, bot_quota_mode: "normal", bot_join_team: "T",
    bot_join_after_player: 0, bot_chatter: "off", bot_stop: 1, bot_allow_grenades: 0, sv_disable_radar: 1,
};

let settings = sanitize(), bests = {}, history = {}, stats = createStats(), finished = false, lastThink = 0, nextDraw = 0;
/** Copy of the player data while an automated run is in progress; nothing is written to disk meanwhile. */
let sandboxed;
/** Drill of the warm-up that is being played, and the points made in the ones before it. */
let stage = 0, stageScores = [];
/** Digits of a colour code that is still being entered in the menu. */
let typedHex = "";
/** The arena trains one person; anyone else who joins shares the platform but not the statistics. */
let trainee;


function load() {
    try {
        const saved = JSON.parse(Instance.GetSaveData() || "{}");
        settings = sanitize(saved.settings);
        bests = saved.bests ?? {};
        history = saved.history ?? {};
    } catch (e) {
        Console.Log(`[arena] ignoring unreadable save data: ${e}`);
    }
    // The loaded map decides, however it was started.
    const current = ATMOSPHERES.find((a) => Instance.GetMapName().endsWith(a.map));
    if (current) settings.atmosphere = current.id;
}
const save = () => sandboxed || Instance.SetSaveData(JSON.stringify({ settings, bests, history }));

function applyServerRules() {
    // bot_stop is a cheat convar; without it the bots would follow their own AI instead of the script.
    Console.SetConvar("sv_cheats", true);
    for (const [name, value] of Object.entries(SERVER_RULES)) Console.ServerCommand(`${name} ${value}`);
    Console.ServerCommand("mp_warmup_end");
}

const traineePawn = () => {
    const pawn = trainee?.IsValid() ? trainee.GetPlayerPawn() : undefined;
    return pawn instanceof CSPlayerPawn ? pawn : undefined;
};
const isBotPawn = (entity) => entity instanceof CSPlayerPawn && entity.GetOriginalPlayerController().IsBot();
const slot = () => trainee.GetPlayerSlot();

/** The engine refuses to hand out special knives by name, so a plain one is given and then converted. */
function giveKnife(pawn) {
    pawn.GiveNamedItem("weapon_knife");
    const { definition } = knife(settings);
    if (definition) pawn.FindWeaponBySlot(CSGearSlot.KNIFE)?.FireInput({ input: "ChangeSubclass", value: String(definition) });
}

function equip() {
    const pawn = traineePawn();
    if (!pawn?.IsAlive()) return;
    pawn.DestroyWeapons();
    giveKnife(pawn);
    pawn.GiveNamedItem(choice(settings, "weapon").item, true);
    pawn.SetArmor(100);
    pawn.SetHasHelmet(true);
}

/** Draws the new knife right away, so it can be seen while choosing. */
function swapKnife() {
    const pawn = traineePawn();
    if (!pawn?.IsAlive()) return;
    const old = pawn.FindWeaponBySlot(CSGearSlot.KNIFE);
    if (old) pawn.DestroyWeapon(old);
    giveKnife(pawn);
    const drawn = pawn.FindWeaponBySlot(CSGearSlot.KNIFE);
    if (drawn) pawn.SwitchToWeapon(drawn);
}

function placeOnPlatform(pawn) {
    pawn.Teleport({ position: { x: 0, y: 0, z: standingHeight(Instance.GetGameTime()) + 2 }, angles: { pitch: 0, yaw: 90, roll: 0 }, velocity: { x: 0, y: 0, z: 0 } });
}

function applySettings() {
    Console.ServerCommand(`sv_infinite_ammo ${settings.noreload ? 1 : 2}`);
    Console.ServerCommand(`mp_damage_headshot_only ${settings.headshot ? 1 : 0}`);
    setBotCount(settings.bots);
}

/** Files the run that is about to end. Timed runs only count when they were played to the end. */
function closeRun() {
    if (stats.closed || settings.goal === "zen" || (settings.goal !== "free" && !finished)) return;
    stats.closed = true;
    settleShot(stats);
    // Free play has no fixed end, so time spent idle after the last kill is not held against the player.
    const summary = summarize(stats, settings.goal === "free" ? stats.lastKillAt : Instance.GetGameTime());
    if (addRun(history, bestKey(settings), summary)) save();
}

/** The settings as they are played: the warm-up picks the movement itself. */
const played = () => (settings.goal === "warmup" ? { ...settings, movement: STAGES[stage].movement } : settings);

function announceStage(now) {
    if (settings.goal === "warmup") showBanner(slot(), `${stage + 1} / ${STAGES.length}   ${STAGES[stage].label}`, now);
}

const bankStage = () => stageScores.push(stats.score - stageScores.reduce((a, b) => a + b, 0));

function advanceWarmup(elapsed, now) {
    if (settings.goal !== "warmup" || stageAt(elapsed, settings.drill) === stage) return;
    bankStage();
    stage = stageAt(elapsed, settings.drill);
    redeployBots(played(), now);
    announceStage(now);
}

function moveArena() {
    paintScene(settings);
    setPlatform(settings.platform, Instance.GetGameTime());
    setCovers(settings.covers);
}

function startRun() {
    closeRun();
    stats = createStats();
    finished = false;
    stage = 0;
    stageScores = [];
    const pawn = traineePawn();
    if (pawn?.IsAlive()) {
        placeOnPlatform(pawn);
        equip();
    }
    redeployBots(played(), Instance.GetGameTime());
    if (!trainee) return;
    showResults(slot(), false);
    announceStage(Instance.GetGameTime());
}

function finishRun(now) {
    finished = true;
    closeRun();
    const summary = summarize(stats, now), key = bestKey(settings), timed = limits(settings).seconds !== undefined;
    const score = timed ? summary.score : Number(summary.elapsed.toFixed(1));
    const previous = bests[key];
    const isRecord = previous === undefined || (timed ? score > previous : score < previous);
    if (isRecord) {
        bests[key] = score;
        save();
    }
    const show = (v) => (timed ? `${v} points` : `${v.toFixed(1)} s`);
    drawResults(slot(), { title: goalTitle(settings), summary, score: show(score), best: show(bests[key]), isRecord });
    if (settings.goal === "warmup") bankStage();
    drawStages(slot(), stageScores);
    showResults(slot(), true);
}

function clock(now) {
    const { elapsed } = summarize(stats, now);
    if (settings.goal === "warmup") return stageTimeLeft(elapsed, settings.drill);
    return settings.goal === "time" ? settings.seconds - elapsed : elapsed;
}

function think() {
    const now = Instance.GetGameTime(), dt = Math.min(0.1, Math.max(0.001, now - lastThink));
    lastThink = now;
    Instance.SetNextThink(now);

    if (!trainee?.IsValid() || !trainee.IsConnected())
        trainee = Instance.GetAllPlayerControllers().find((c) => c.IsConnected() && !c.IsBot() && c.GetTeamNumber() === TEAM_PLAYER);
    if (!trainee) return;

    const pawn = traineePawn();
    if (pawn && !pawn.IsAlive()) pawn.Reset();
    if (pawn?.IsAlive()) {
        const p = pawn.GetAbsOrigin();
        if (!pawn.IsNoclipping() && (Math.hypot(p.x, p.y) > PLATFORM.radius + 20 || p.z < lowestHeight(now) - 24)) placeOnPlatform(pawn);
        updateEdge(p, standingHeight(now), pawn.IsNoclipping() || feedback(settings).isCalm);
        drawKeys(slot(), pawn);
        if (pawn.WasInputJustPressed(CSInputs.USE) && !isResultsOpen(slot())) toggleMenu(!isMenuOpen(slot()));
    }

    updateCovers(settings.covers, now, botPositions());
    updateNotes(slot(), now);
    if (!finished) {
        updateBots(played(), now, dt, (bot) => {
            // Counts as the suicide of the bot, not as a kill of the player.
            if (feedback(settings).isCalm) return bot.Kill();
            breakStreak(stats);
            stats.escapes++;
            showPoints(slot(), penalizeEscape(stats), "ESCAPED", now);
        });
        if (pawn?.IsAlive()) updateSight(pawn, liveTargets(), now);
        const goal = limits(settings), elapsed = stats.startedAt === undefined ? 0 : now - stats.startedAt;
        if ((goal.seconds && elapsed >= goal.seconds) || (goal.kills && stats.kills >= goal.kills)) finishRun(now);
        else advanceWarmup(elapsed, now);
        if (now >= nextDraw) {
            nextDraw = now + 0.1;
            drawStats(slot(), summarize(stats, now), clock(now));
        }
    }
}

/** The current run is not in the history yet, but its misses already say something. */
const drawProgress = () => drawHistory(slot(), history[bestKey(settings)], stats.closed ? undefined : stats.misses);

function toggleMenu(open) {
    if (open) {
        drawSettings(slot(), settings);
        drawProgress();
    }
    showMenu(slot(), open);
}

const isCosmetic = (a, b) => Object.keys(b).every((k) => COSMETIC.includes(k) || a[k] === b[k]);

/** Every option takes effect immediately; anything that changes difficulty restarts the run. */
function changeSettings(next) {
    const previous = settings;
    if (!isCosmetic(previous, next)) closeRun();
    settings = next;
    typedHex = settings.tint;
    save();
    drawSettings(slot(), settings);
    if (previous.knife !== next.knife) swapKnife();
    if (previous.tint !== next.tint) paintScene(settings);
    if (previous.atmosphere !== next.atmosphere) {
        closeRun();
        Console.ServerCommand(`map_workshop ${ADDON} ${choice(next, "atmosphere").map}`);
        return;
    }
    if (isCosmetic(previous, next)) return;
    applySettings();
    if (previous.covers !== next.covers || previous.platform !== next.platform) moveArena();
    startRun();
    drawProgress();
}

function pressHexKey(key) {
    typedHex = typeHex(typedHex || settings.tint, key);
    if (isHex(typedHex)) changeSettings({ ...settings, tint: typedHex });
    else drawHex(slot(), typedHex);
}

function start() {
    load();
    applyServerRules();
    applySettings();
    lastThink = Instance.GetGameTime();
    Instance.SetNextThink(lastThink);
    Console.Log("[arena] activated");
}

Instance.SetThink(think);
Instance.OnActivate(() => {
    start();
    // Movers ignore inputs that arrive while the map is still activating.
    Instance.Delay(0.5).then(moveArena);
});
Instance.OnScriptReload({
    after: () => {
        start();
        moveArena();
        for (const c of Instance.GetAllPlayerControllers()) if (c.IsConnected() && !c.IsBot()) welcome(c);
    },
});

function welcome(player) {
    player.JoinTeam(TEAM_PLAYER);
    if (trainee && trainee !== player && trainee.IsValid() && trainee.IsConnected()) return;
    trainee = player;
    forgetScreen(slot());
    drawSettings(slot(), settings);
    showPage(slot(), PAGES[0]);
    toggleMenu(true);
}

Instance.OnPlayerActivate(({ player }) => {
    if (!player.IsBot()) welcome(player);
});
Instance.OnPlayerDisconnect(({ playerSlot }) => {
    forgetBot(playerSlot);
    if (trainee?.GetPlayerSlot() === playerSlot) closeRun();
});
Instance.OnPlayerReset(({ player }) => {
    // Weapons handed out during the reset itself are overwritten by the default loadout.
    Instance.QueueAfterThinks(() => {
        if (player.IsValid() && player === traineePawn() && player.IsAlive()) {
            placeOnPlatform(player);
            equip();
        }
    });
});

Instance.OnModifyPlayerDamage(({ player, attacker }) => {
    if (!isBotPawn(player) || isVanishing(player.GetOriginalPlayerController())) return { abort: true };
    // Falls, crushing covers and stray bot fire must never kill a bot: that is what spammed the chat in the old map.
    if (!(attacker instanceof CSPlayerPawn) || isBotPawn(attacker)) return { abort: true };
});

const HIT_ZONES = new Map([[CSHitGroup.HEAD, "head"], ...[CSHitGroup.LEFTARM, CSHitGroup.RIGHTARM, CSHitGroup.LEFTLEG, CSHitGroup.RIGHTLEG].map((g) => [g, "limbs"])]);

/** Remembered because the kill event itself does not say where the bullet landed. */
let lastHitGroup = CSHitGroup.INVALID, lastReaction;
Instance.OnPlayerDamage(({ player, attacker, damageTypes, hitGroup }) => {
    if (finished || attacker !== traineePawn() || !isBotPawn(player)) return;
    lastHitGroup = hitGroup;
    if (!(damageTypes & CSDamageTypes.BULLET)) return;
    if (!stats.shotLanded) refundShot(stats);
    recordHit(stats, HIT_ZONES.get(hitGroup));
    const now = Instance.GetGameTime(), since = takeExposure(player.GetOriginalPlayerController().GetPlayerSlot());
    if (since !== undefined) lastReaction = recordReaction(stats, since, now);
    if (feedback(settings).hitsound === "on") Entities.FireInput({ name: hitGroup === CSHitGroup.HEAD ? "sound_head" : "sound_hit", input: "StartSound" });
});
Instance.OnPlayerKill(({ player, attacker }) => {
    if (!isBotPawn(player)) return;
    const now = Instance.GetGameTime();
    onBotKilled(player.GetOriginalPlayerController(), now);
    if (finished || attacker !== traineePawn()) return;
    const headshot = lastHitGroup === CSHitGroup.HEAD;
    recordKill(stats, headshot, now);
    showPoints(slot(), applyPoints(stats, killPoints({ headshot, reaction: lastReaction, streak: stats.streak })), headshot ? "HEADSHOT" : "KILL", now);
    lastReaction = undefined;
});
Instance.OnGunFire(({ weapon }) => {
    if (!finished && trainee && weapon.GetOwner() === traineePawn()) {
        recordShot(stats, Instance.GetGameTime());
        chargeShot(stats);
    }
});

/** Runs before the damage of the same bullet is dealt, so a cause noted here is dropped again if the bullet turns out to hit. */
Instance.OnBulletImpact(({ weapon, position }) => {
    const pawn = traineePawn();
    // A bullet that goes through something reports every surface; the first one is where it was aimed.
    if (finished || !pawn || weapon.GetOwner() !== pawn || stats.shotLanded || stats.impactSeen) return;
    stats.impactSeen = true;
    const targets = [...liveTargets()].filter(([s]) => isSighted(s)).map(([, bot]) => ({ head: bot.GetEyePosition(), feet: bot.GetAbsOrigin(), velocity: bot.GetAbsVelocity() }));
    stats.missCause = classifyMiss({ eye: pawn.GetEyePosition(), impact: position, targets, headOnly: settings.headshot });
});

Instance.OnCustomHudClicked(({ player, layout, buttonId }) => {
    if (player !== trainee || !isLayout(layout)) return;
    if (buttonId.startsWith("tab__")) return showPage(slot(), buttonId.slice(5));
    if (buttonId.startsWith("hex__")) return pressHexKey(buttonId.slice(5));
    if (buttonId === "menu_close") return toggleMenu(false);
    if (buttonId === "menu_start" || buttonId === "results_again") {
        toggleMenu(false);
        return startRun();
    }
    if (buttonId === "results_menu") {
        startRun();
        return toggleMenu(true);
    }
    const next = applyButton(settings, buttonId);
    if (next) changeSettings(next);
});

/** The menu has no text field, so a colour code from elsewhere is entered through the chat. */
Instance.OnPlayerChat(({ player, text }) => {
    const tint = hexFromChat(text);
    if (tint && player === trainee) changeSettings({ ...settings, tint });
});

// Development hooks: lets the automated in-game checks press menu buttons from the console.
Console.RegisterCheatCommand("arena_click", (args) => {
    const next = applyButton(settings, args.trim());
    if (next) changeSettings(next);
    else if (args.trim().startsWith("hex__")) pressHexKey(args.trim().slice(5));
    else if (args.trim().startsWith("tab__")) showPage(slot(), args.trim().slice(5));
    else if (args.trim() === "menu") toggleMenu(!isMenuOpen(slot()));
    else if (args.trim() === "start") { toggleMenu(false); startRun(); }
});
/** `arena_sandbox 1` before an automated run and `0` after it: the settings and records of the player come back untouched. */
Console.RegisterCheatCommand("arena_sandbox", (args) => {
    if (args.trim() === "1") sandboxed ??= JSON.stringify({ settings, bests, history });
    else if (sandboxed) {
        const original = JSON.parse(sandboxed);
        sandboxed = undefined;
        changeSettings(sanitize(original.settings));
        ({ bests, history } = original);
        startRun();
        save();
        toggleMenu(true);
    }
});
Console.RegisterCheatCommand("arena_status", () => {
    const now = Instance.GetGameTime();
    Console.Log(`[arena] ${JSON.stringify({ settings, stats: summarize(stats, now), clock: formatTime(clock(now)), finished, sighted: [...liveTargets()].filter(([s]) => isSighted(s)).map(([s, p]) => [s, ...Object.values(p.GetEyePosition()).map((v) => Math.round(v * 10) / 10)]), view: traineePawn()?.GetEyeAngles(), eye: traineePawn()?.GetEyePosition(), bots: botPositions().map((p) => [Math.round(p.x), Math.round(p.y), Math.round(p.z)]) })}`);
});
