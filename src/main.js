import { Instance, Console, Entities, GameRules, CSDamageTypes, CSGearSlot, CSHitGroup, CSInputs, CSPlayerPawn } from "cs_script/point_script";
import { PLATFORM } from "./layout.js";
import { sanitize, applyButton, bestKey, choice, knife, feedback, limits, goalOf, goalTitle, isGrid, COSMETIC, ATMOSPHERES, PAGES } from "./settings.js";
import { createStats, recordShot, settleShot, recordHit, recordKill, recordReaction, breakStreak, summarize, formatTime } from "./stats.js";
import { killPoints, applyPoints, penalizeEscape, chargeShot, refundShot } from "./score.js";
import { botControllers, seatBots, castBots, updateBots, holdBots, redeployBots, onBotKilled, isUntouchable, forgetBot, botPositions, liveTargets } from "./bots.js";
import { updateSight, takeExposure, isSighted } from "./sight.js";
import { addRun } from "./history.js";
import { classifyMiss } from "./misses.js";
import { isUnsteady, paceOf, topSpeed } from "./speed.js";
import { WIDGETS, placeOf } from "./places.js";
import { stageOf, stageAt, stageTimeLeft } from "./warmup.js";
import { paintScene } from "./scene.js";
import { typeHex, isHex, hexFromChat } from "./tint.js";
import { addPlay, dayNumber } from "./activity.js";
import { ADDON } from "./release.js";
import { CODE, CODE_KEYS, followCode } from "./secret.js";
import { clearGrid, keepGrid, paintGrid, shootGrid, gridPositions } from "./targets.js";
import { setPlatform, standingHeight, lowestHeight } from "./platform.js";
import { updateEdge } from "./edge.js";
import { setCovers, updateCovers } from "./covers.js";
import { isLayout, forgetScreen, showMenu, showPage, showResults, isMenuOpen, isResultsOpen, drawSettings, drawStats, drawResults, drawHistory, showPoints, showBanner, updateNotes, drawKeys, drawStages, drawHex, drawCalendar, drawDay, drawGauge, drawPicked, showEditor, isEditing, flipEditorBar } from "./ui.js";

// mp_timelimit must stay as the game mode sets it: with 0 the freeze time of Custom never ends and nobody can shoot.
const SERVER_RULES = {
    mp_ignore_round_win_conditions: 1, mp_freezetime: 0, mp_team_intro_time: 0, mp_roundtime: 60, mp_autoteambalance: 0, mp_limitteams: 0,
    mp_autokick: 0, mp_solid_teammates: 0, mp_death_drop_gun: 0, mp_death_drop_grenade: 0, mp_buytime: 0, mp_playercashawards: 0,
    mp_teamcashawards: 0, mp_maxmoney: 0, mp_startmoney: 0, mp_warmup_pausetimer: 0, bot_quota_mode: "normal",
    bot_join_after_player: 0, bot_chatter: "off", bot_allow_grenades: 0, sv_disable_radar: 1,
    // A pistol is the signal to crouch, see bots.js, so nobody may start out with one.
    mp_t_default_secondary: '""', mp_ct_default_secondary: '""',
    // Some game modes protect whoever respawns for up to ten seconds; here only the setting decides.
    mp_respawn_immunitytime: -1,
};
/** The countdown music plays whenever the round clock drops to ten seconds, so it is wound up again long before that. */
const ROUND_TIME = { full: 3600, low: 60 };
const SILENCE_EVERY = 1;

let settings = sanitize(), bests = {}, history = {}, activity = {}, stats = createStats(), finished = false, lastThink = 0, nextDraw = 0, nextSilence = 0;
/** Clock of the run. It stands still while the menu is open, and so do the bots. */
let runTime = 0;
/** Movers ignore inputs while the map is activating. Until then nothing is sent, or the script would believe they had moved. */
let areMoversReady = false;
/** Copy of the player data while an automated run is in progress; nothing is written to disk meanwhile. */
let sandboxed;
/** Set while the map reloads itself in another game mode, so that it can never do so twice in a row. */
let hasSwitchedMode = false;
/** Drill of the warm-up that is being played, and the points made in the ones before it. */
let stage = 0, stageScores = [];
/** Digits of a colour code that is still being entered in the menu. */
let typedHex = "";
/** Play that is not in the calendar yet. Saving writes to the disk, so it is collected first. */
let unsaved = { seconds: 0, kills: 0 }, lastActionAt = -Infinity;
const PAUSE = 20, SAVE_EVERY = 60;
/** Panel that the next click in the editor moves. */
let picked = WIDGETS[0].id;
/** Keys of the secret code entered so far, and the goal to go back to when it is entered again. */
let codeProgress = 0, goalBefore = "free";
/** The arena trains one person; anyone else who joins shares the platform but not the statistics. */
let trainee;

function load() {
    try {
        const saved = JSON.parse(Instance.GetSaveData() || "{}");
        settings = sanitize(saved.settings);
        bests = saved.bests ?? {};
        history = saved.history ?? {};
        activity = saved.activity ?? {};
        hasSwitchedMode = saved.hasSwitchedMode === true;
    } catch (e) {
        Console.Log(`[arena] ignoring unreadable save data: ${e}`);
    }
    // The loaded map decides, however it was started.
    const current = ATMOSPHERES.find((a) => Instance.GetMapName().endsWith(a.map));
    if (current) settings.atmosphere = current.id;
    typedHex = settings.tint;
}
/** The hidden mode is not remembered, so nothing gives it away the next time the map is loaded. */
const remembered = () => (isGrid(settings) ? { ...settings, goal: goalBefore } : settings);
const save = () => sandboxed || Instance.SetSaveData(JSON.stringify({ settings: remembered(), bests, history, activity, hasSwitchedMode }));

/** Deathmatch and its relatives hold the round clock at 0:00 no matter what the script asks for, and hand out weapons of their own. Casual does neither. */
function leaveGunGame() {
    const isGunGame = Console.GetConvarNumber("game_type") === 1, isAllowed = isGunGame && !hasSwitchedMode;
    if (hasSwitchedMode || isAllowed) {
        hasSwitchedMode = isAllowed;
        save();
    }
    if (!isAllowed) return;
    for (const command of ["game_type 0", "game_mode 0", `map_workshop ${ADDON} ${choice(settings, "atmosphere").map}`]) Console.ServerCommand(command);
}

function applyServerRules() {
    Console.SetConvar("sv_cheats", true);
    // This tree replaces the AI of the game, so the bots leave everything but their stance to the script. They read it when they join.
    Console.SetConvar("mp_bot_ai_bt", "scripts/ai/aim_reflex.kv3");
    Console.SetConvar("bot_stop", "0");
    for (const [name, value] of Object.entries(SERVER_RULES)) Console.ServerCommand(`${name} ${value}`);
    Console.ServerCommand("mp_warmup_end");
}

function savePlay() {
    if (unsaved.seconds < 1 && !unsaved.kills) return;
    // At least one second, so kills made right before leaving are not lost.
    addPlay(activity, dayNumber(), Math.max(1, Math.round(unsaved.seconds)), unsaved.kills);
    unsaved = { seconds: 0, kills: 0 };
    save();
}

/** Only time spent shooting counts, not a game left open on the menu. */
function trackPlay(now, dt) {
    if (now - lastActionAt > PAUSE || isMenuOpen(slot()) || isResultsOpen(slot())) return;
    unsaved.seconds += dt;
    if (unsaved.seconds >= SAVE_EVERY) savePlay();
}

const traineePawn = () => {
    const pawn = trainee?.IsValid() ? trainee.GetPlayerPawn() : undefined;
    return pawn instanceof CSPlayerPawn ? pawn : undefined;
};
const ownTeam = () => choice(settings, "team").value;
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

/** The last knife that was handed out straight into the hand. */
let drawnKnife;

/** Draws the new knife right away, so it can be seen while choosing. */
function swapKnife() {
    const pawn = traineePawn();
    if (!pawn?.IsAlive()) return;
    const old = pawn.FindWeaponBySlot(CSGearSlot.KNIFE);
    if (old) pawn.DestroyWeapon(old);
    giveKnife(pawn);
    drawnKnife = pawn.FindWeaponBySlot(CSGearSlot.KNIFE);
    if (drawnKnife) pawn.SwitchToWeapon(drawnKnife);
}

/**
 * A knife that is converted in its sheath, as at the start of a run or after a death, shows up as a black standard knife on the screen of the player.
 * Only one that goes straight into the hand gets its real look, so it is handed out again when it is first drawn. It keeps the look from then on.
 */
function refreshKnife(pawn) {
    const active = pawn.GetActiveWeapon();
    if (active && active !== drawnKnife && active === pawn.FindWeaponBySlot(CSGearSlot.KNIFE)) swapKnife();
}

/** How fast the player moves, and how fast the gun allows. */
function motionOf(pawn) {
    const { x, y } = pawn.GetAbsVelocity();
    return { speed: Math.hypot(x, y), top: topSpeed(choice(settings, "weapon"), pawn.IsScoped()), isAirborne: !pawn.GetGroundEntity() };
}

function drawSpeed(pawn) {
    if (feedback(settings).gauge === "off" && !isEditing(slot())) return;
    const motion = motionOf(pawn), hasKnife = pawn.GetActiveWeapon() === pawn.FindWeaponBySlot(CSGearSlot.KNIFE);
    drawGauge(slot(), motion.speed, hasKnife ? undefined : paceOf(motion));
}

function placeOnPlatform(pawn) {
    pawn.Teleport({ position: { x: 0, y: 0, z: standingHeight(Instance.GetGameTime()) + 2 }, angles: { pitch: 0, yaw: 90, roll: 0 }, velocity: { x: 0, y: 0, z: 0 } });
}

const botCount = () => (isGrid(settings) ? 0 : settings.bots);

function applySettings() {
    Console.ServerCommand(`sv_infinite_ammo ${settings.noreload ? 1 : 2}`);
    Console.ServerCommand(`mp_damage_headshot_only ${settings.headshot ? 1 : 0}`);
    seatBots(settings, botCount());
}

/** The marks belong to the engine and stay visible on every wall, also in Mono where bullets leave no hole. */
function applyImpacts() {
    const { value } = choice(feedback(settings), "impacts");
    Console.ServerCommand(`sv_showimpacts ${value ? 1 : 0}`);
    if (value) Console.ServerCommand(`sv_showimpacts_time ${value}`);
}

/** Files the run that is about to end. Timed runs only count when they were played to the end. */
function closeRun() {
    if (stats.closed || settings.zen || (settings.goal !== "free" && !finished)) return;
    stats.closed = true;
    settleShot(stats);
    // Free play has no fixed end, so time spent idle after the last kill is not held against the player.
    const summary = summarize(stats, settings.goal === "free" ? stats.lastKillAt : runTime);
    if (addRun(history, bestKey(settings), summary)) save();
}

/** The settings as they are played: the warm-up picks the movement itself, and nothing may stand in front of the grid. */
function played() {
    if (isGrid(settings)) return { ...settings, platform: "raised", covers: "off" };
    return goalOf(settings) === "warmup" ? { ...settings, movement: stageOf(stage).movement } : settings;
}

function announceStage() {
    if (goalOf(settings) === "warmup") showBanner(slot(), `${stage + 1} / ${settings.drills}   ${stageOf(stage).label.toUpperCase()}`, Instance.GetGameTime());
}

const bankStage = () => stageScores.push(stats.score - stageScores.reduce((a, b) => a + b, 0));

function advanceWarmup(elapsed) {
    if (goalOf(settings) !== "warmup" || stageAt(elapsed, settings) === stage) return;
    bankStage();
    stage = stageAt(elapsed, settings);
    // Penalties of this drill must not eat into the points of the ones before it.
    stats.floor = stats.score;
    redeployBots(played(), runTime);
    announceStage();
}

function moveArena() {
    paintScene(settings);
    if (!areMoversReady) return;
    setPlatform(played().platform, Instance.GetGameTime());
    setCovers(played().covers);
}

function startRun() {
    closeRun();
    stats = createStats();
    finished = false;
    stage = 0;
    stageScores = [];
    lastHits.clear();
    const pawn = traineePawn();
    if (pawn?.IsAlive()) {
        placeOnPlatform(pawn);
        equip();
    }
    clearGrid();
    if (!isGrid(settings)) redeployBots(played(), runTime);
    if (!trainee) return;
    showResults(slot(), false);
    announceStage();
}

function finishRun() {
    finished = true;
    closeRun();
    savePlay();
    const summary = summarize(stats, runTime), key = bestKey(settings), timed = limits(settings).seconds !== undefined;
    const score = timed ? summary.score : Number(summary.elapsed.toFixed(1));
    const previous = bests[key];
    const isRecord = timed ? score > (previous ?? 0) : previous === undefined || score < previous;
    if (isRecord) {
        bests[key] = score;
        save();
    }
    const show = (v) => (timed ? `${v} points` : `${v.toFixed(1)} s`);
    drawResults(slot(), { title: goalTitle(settings), summary, score: show(score), best: bests[key] === undefined ? "No best yet" : `Best ${show(bests[key])}`, isRecord });
    if (settings.goal === "warmup") bankStage();
    drawStages(slot(), stageScores);
    showResults(slot(), true);
}

function clock() {
    const { elapsed } = summarize(stats, runTime);
    if (goalOf(settings) === "warmup") return stageTimeLeft(elapsed, settings);
    const { seconds } = limits(settings);
    return seconds ? seconds - elapsed : elapsed;
}

/** Into the hidden mode and back out of it. Any goal in the menu leads out as well. */
function toggleGrid() {
    if (isGrid(settings)) return changeSettings({ ...settings, goal: goalBefore });
    goalBefore = settings.goal;
    changeSettings({ ...settings, goal: "grid" });
    showBanner(slot(), "GRIDSHOT", Instance.GetGameTime());
}

function watchCode(pawn) {
    codeProgress = followCode(codeProgress, CODE_KEYS.filter((key) => pawn.WasInputJustPressed(CSInputs[key])));
    if (codeProgress < CODE.length) return;
    codeProgress = 0;
    toggleGrid();
}

/**
 * Ends any music of the game. On Linux the countdown music was reported to repeat for minutes, for a reason that is not known,
 * so it is stopped at regular intervals instead of at the moment it starts. The hit sound lends its entity and gets its own sound back at once.
 */
function stopMusic() {
    const inputs = [["SetSoundEventName", "StopSoundEvents.StopAllMusic"], ["StartSound"], ["SetSoundEventName", "AimReflex.Hit"]];
    for (const [input, value] of inputs) Entities.FireInput({ name: "sound_hit", input, value });
}

function think() {
    const now = Instance.GetGameTime(), dt = Math.min(0.1, Math.max(0.001, now - lastThink));
    lastThink = now;
    Instance.SetNextThink(now);
    const roundLeft = GameRules.GetRoundRemainingTime();
    // At exactly 0 no round is running; winding that clock up again and again would start the music each time.
    if (roundLeft > 0 && roundLeft < ROUND_TIME.low) GameRules.SetRoundRemainingTime(ROUND_TIME.full);

    if (!trainee?.IsValid() || !trainee.IsConnected())
        trainee = Instance.GetAllPlayerControllers().find((c) => c.IsConnected() && !c.IsBot() && c.GetTeamNumber() === ownTeam());
    if (!trainee) return;

    const pawn = traineePawn();
    if (pawn && !pawn.IsAlive()) pawn.Reset();
    if (pawn?.IsAlive()) {
        const p = pawn.GetAbsOrigin();
        if (!pawn.IsNoclipping() && (Math.hypot(p.x, p.y) > PLATFORM.radius + 20 || p.z < lowestHeight(now) - 24)) placeOnPlatform(pawn);
        updateEdge(p, standingHeight(now), pawn.IsNoclipping() || feedback(settings).isCalm);
        drawKeys(slot(), pawn);
        drawSpeed(pawn);
        refreshKnife(pawn);
        if (pawn.WasInputJustPressed(CSInputs.USE) && !isResultsOpen(slot())) toggleMenu(!isMenuOpen(slot()));
    }

    updateNotes(slot(), now);
    if (now >= nextSilence) {
        nextSilence = now + SILENCE_EVERY;
        stopMusic();
    }
    trackPlay(now, dt);
    if (finished || isMenuOpen(slot())) holdBots();
    if (isMenuOpen(slot())) return;
    if (pawn?.IsAlive() && !isResultsOpen(slot())) watchCode(pawn);
    runTime += dt;
    if (areMoversReady) updateCovers(played().covers, runTime, botPositions());
    if (!finished) {
        if (isGrid(settings)) keepGrid(settings, runTime);
        else updateBots(played(), runTime, dt, (bot) => {
            lastHits.delete(bot);
            // Counts as the suicide of the bot, not as a kill of the player.
            if (feedback(settings).isCalm) return bot.Kill();
            breakStreak(stats);
            stats.escapes++;
            showPoints(slot(), penalizeEscape(stats), "ESCAPED", now);
        });
        if (pawn?.IsAlive()) updateSight(pawn, liveTargets(), runTime);
        const goal = limits(settings), elapsed = stats.startedAt === undefined ? 0 : runTime - stats.startedAt;
        if ((goal.seconds && elapsed >= goal.seconds) || (goal.kills && stats.kills >= goal.kills)) finishRun();
        else advanceWarmup(elapsed);
        if (now >= nextDraw) {
            nextDraw = now + 0.1;
            drawStats(slot(), summarize(stats, runTime), clock());
        }
    }
}

/** The current run is not in the history yet, but its misses already say something. */
const drawProgress = () => drawHistory(slot(), history[bestKey(settings)], stats.closed ? undefined : stats.misses);

function toggleMenu(open) {
    if (open) {
        savePlay();
        drawCalendar(slot(), activity, dayNumber());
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
    if (previous.look !== next.look) castBots(settings);
    if (previous.accent !== next.accent) paintGrid(settings);
    if (feedback(previous).impacts !== feedback(next).impacts) applyImpacts();
    if (previous.atmosphere !== next.atmosphere) {
        closeRun();
        savePlay();
        Console.ServerCommand(`map_workshop ${ADDON} ${choice(next, "atmosphere").map}`);
        return;
    }
    if (isCosmetic(previous, next)) return;
    applySettings();
    if (previous.team !== next.team) {
        trainee?.JoinTeam(ownTeam());
        // A side seats ten, so with ten bots the last one only fits in once the player has left.
        seatBots(settings, botCount());
    }
    if (previous.covers !== next.covers || previous.platform !== next.platform || isGrid(previous) !== isGrid(next)) moveArena();
    startRun();
    drawProgress();
}

/** Buttons of the screen on which the panels are placed. Returns whether it was one of them. */
function pressEditor(buttonId) {
    const place = placeOf(buttonId), target = WIDGETS.find((w) => buttonId === `pick__${w.id}`);
    if (target) picked = target.id;
    else if (place) changeSettings({ ...settings, places: { ...settings.places, [picked]: place } });
    else if (buttonId === "editor_reset") changeSettings({ ...settings, places: {} });
    else if (buttonId === "editor_open") {
        drawStats(slot(), summarize(stats, runTime), clock());
        showEditor(slot(), true);
    } else if (buttonId === "editor_done") showEditor(slot(), false);
    else if (buttonId === "editor_flip") flipEditorBar(slot());
    else return false;
    drawPicked(slot(), picked);
    return true;
}

function pressHexKey(key) {
    typedHex = typeHex(typedHex, key);
    if (isHex(typedHex)) changeSettings({ ...settings, tint: typedHex });
    else drawHex(slot(), typedHex);
}

function start() {
    load();
    applyServerRules();
    applySettings();
    applyImpacts();
    // They load while the menu is still open, so the first bots do not have to wait for them.
    castBots(settings);
    lastThink = Instance.GetGameTime();
    Instance.SetNextThink(lastThink);
    Console.Log("[arena] activated");
}

Instance.SetThink(think);
Instance.OnActivate(() => {
    start();
    leaveGunGame();
    Instance.Delay(0.5).then(() => {
        areMoversReady = true;
        moveArena();
    });
});
Instance.OnScriptReload({
    after: () => {
        start();
        areMoversReady = true;
        moveArena();
        for (const c of Instance.GetAllPlayerControllers()) if (c.IsConnected() && !c.IsBot()) welcome(c);
    },
});

function welcome(player) {
    player.JoinTeam(ownTeam());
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
    if (trainee?.GetPlayerSlot() !== playerSlot) return;
    closeRun();
    savePlay();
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
    if (!isBotPawn(player) || isUntouchable(player.GetOriginalPlayerController())) return { abort: true };
    // Falls, crushing covers and stray bot fire must never kill a bot: that is what spammed the chat in the old map.
    if (!(attacker instanceof CSPlayerPawn) || isBotPawn(attacker)) return { abort: true };
});

const HIT_ZONES = new Map([[CSHitGroup.HEAD, "head"], ...[CSHitGroup.LEFTARM, CSHitGroup.RIGHTARM, CSHitGroup.LEFTLEG, CSHitGroup.RIGHTLEG].map((g) => [g, "limbs"])]);

/** Last hit on each bot, because the kill event itself does not say where the bullet landed. One bullet can kill two. */
const lastHits = new Map();
Instance.OnPlayerDamage(({ player, attacker, damageTypes, hitGroup }) => {
    if (finished || attacker !== traineePawn() || !isBotPawn(player)) return;
    const hit = { headshot: hitGroup === CSHitGroup.HEAD, reaction: lastHits.get(player)?.reaction };
    lastHits.set(player, hit);
    if (!(damageTypes & CSDamageTypes.BULLET)) return;
    if (!stats.shotLanded) refundShot(stats);
    recordHit(stats, HIT_ZONES.get(hitGroup));
    const since = takeExposure(player.GetOriginalPlayerController().GetPlayerSlot());
    if (since !== undefined) hit.reaction = recordReaction(stats, since, runTime);
    if (feedback(settings).hitsound === "on") Entities.FireInput({ name: hit.headshot ? "sound_head" : "sound_hit", input: "StartSound" });
});
Instance.OnPlayerKill(({ player, attacker }) => {
    if (!isBotPawn(player)) return;
    onBotKilled(player.GetOriginalPlayerController(), runTime);
    const { headshot = false, reaction } = lastHits.get(player) ?? {};
    lastHits.delete(player);
    if (finished || attacker !== traineePawn()) return;
    lastActionAt = Instance.GetGameTime();
    recordKill(stats, headshot, runTime);
    unsaved.kills++;
    showPoints(slot(), applyPoints(stats, killPoints({ headshot, reaction, streak: stats.streak })), headshot ? "HEADSHOT" : "KILL", lastActionAt);
});
Instance.OnGunFire(({ weapon }) => {
    if (!finished && trainee && weapon.GetOwner() === traineePawn()) {
        lastActionAt = Instance.GetGameTime();
        recordShot(stats, runTime);
        chargeShot(stats);
    }
});

/** Unlike with bots a miss ends the streak: on a grid the next target is always in sight. */
function shootTarget(eye, impact) {
    const since = shootGrid(settings, eye, impact, runTime);
    if (since === undefined) return breakStreak(stats);
    refundShot(stats);
    recordHit(stats);
    const reaction = recordReaction(stats, since, runTime);
    recordKill(stats, false, runTime);
    showPoints(slot(), applyPoints(stats, killPoints({ reaction, streak: stats.streak })), "HIT", Instance.GetGameTime());
    if (feedback(settings).hitsound === "on") Entities.FireInput({ name: "sound_hit", input: "StartSound" });
}

/** Runs before the damage of the same bullet is dealt, so a cause noted here is dropped again if the bullet turns out to hit. */
Instance.OnBulletImpact(({ weapon, position }) => {
    const pawn = traineePawn();
    // A bullet that goes through something reports every surface; the first one is where it was aimed.
    if (finished || !pawn || weapon.GetOwner() !== pawn || stats.shotLanded || stats.impactSeen) return;
    stats.impactSeen = true;
    if (isGrid(settings)) return shootTarget(pawn.GetEyePosition(), position);
    const targets = [...liveTargets()].map(([s, bot]) => ({ head: bot.GetEyePosition(), feet: bot.GetAbsOrigin(), velocity: bot.GetAbsVelocity(), isHidden: !isSighted(s) }));
    const isMoving = !choice(settings, "weapon").isMobile && isUnsteady(motionOf(pawn));
    stats.missCause = classifyMiss({ eye: pawn.GetEyePosition(), impact: position, targets, headOnly: settings.headshot, isMoving });
});

Instance.OnCustomHudClicked(({ player, layout, buttonId }) => {
    if (player !== trainee || !isLayout(layout)) return;
    if (buttonId.startsWith("tab__")) return showPage(slot(), buttonId.slice(5));
    if (buttonId.startsWith("day__")) return drawDay(slot(), activity, Number(buttonId.slice(5)));
    if (buttonId.startsWith("hex__")) return pressHexKey(buttonId.slice(5));
    if (pressEditor(buttonId)) return;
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

/** The menu has no text field, so a colour code from elsewhere is entered through the chat. `!r` drops a bad run and `!zen` flips the switch without the menu. */
Instance.OnPlayerChat(({ player, text }) => {
    if (!player || player !== trainee) return;
    const tint = hexFromChat(text);
    if (tint) changeSettings({ ...settings, tint });
    const command = text.trim().toLowerCase();
    if (command === "!zen") changeSettings(applyButton(settings, "zen"));
    if (command !== "!r") return;
    toggleMenu(false);
    startRun();
});

// Development hooks: lets the automated in-game checks press menu buttons from the console.
Console.RegisterCheatCommand("arena_click", (args) => {
    const next = applyButton(settings, args.trim());
    if (next) changeSettings(next);
    else if (args.trim().startsWith("hex__")) pressHexKey(args.trim().slice(5));
    else if (args.trim().startsWith("day__")) drawDay(slot(), activity, Number(args.trim().slice(5)));
    else if (args.trim().startsWith("tab__")) showPage(slot(), args.trim().slice(5));
    else if (pressEditor(args.trim())) return;
    else if (args.trim() === "grid") toggleGrid();
    else if (args.trim() === "menu") toggleMenu(!isMenuOpen(slot()));
    else if (args.trim() === "start") { toggleMenu(false); startRun(); }
});
/** `arena_sandbox 1` before an automated run and `0` after it: the settings and records of the player come back untouched. */
Console.RegisterCheatCommand("arena_sandbox", (args) => {
    if (args.trim() === "1") {
        savePlay();
        sandboxed ??= JSON.stringify({ settings, bests, history, activity });
    } else if (sandboxed) {
        const original = JSON.parse(sandboxed);
        sandboxed = undefined;
        // The run of the test ends here and must not be filed among those of the player.
        stats.closed = true;
        ({ bests, history, activity } = original);
        unsaved = { seconds: 0, kills: 0 };
        changeSettings(sanitize(original.settings));
        startRun();
        save();
        toggleMenu(true);
    }
});
Console.RegisterCheatCommand("arena_status", () => {
    Console.Log(`[arena] ${JSON.stringify({ settings, stats: summarize(stats, runTime), clock: formatTime(clock()), round: GameRules.GetRoundRemainingTime(), finished, sighted: isGrid(settings) ? gridPositions(settings).map((p, i) => [i, p.x, p.y, p.z]) : [...liveTargets()].filter(([s]) => isSighted(s)).map(([s, p]) => [s, ...Object.values(p.GetEyePosition()).map((v) => Math.round(v * 10) / 10)]), view: traineePawn()?.GetEyeAngles(), eye: traineePawn()?.GetEyePosition(), team: trainee?.GetTeamNumber(), looks: botControllers().map((c) => [c.GetTeamNumber(), c.GetPlayerPawn()?.IsAlive(), c.GetPlayerPawn()?.GetModelName().match(/[^/]+(?=\.vmdl)/)?.[0]]), ducked: botControllers().filter((c) => c.GetPlayerPawn()?.IsDucked()).map((c) => c.GetPlayerSlot()), bots: botPositions().map((p) => [Math.round(p.x), Math.round(p.y), Math.round(p.z)]) })}`);
});
