import { Entities, CustomHudLayout, CSInputs } from "cs_script/point_script";
import { BOTS, CHOICES, GRID_TARGETS, KNIVES, PAGES, TOGGLES, TARGETS, choice, feedback, goalOf, goalTitle, isGrid, movementText, targetText } from "./settings.js";
import { formatTime } from "./stats.js";
import { chart, averageRuns, CHART_STEPS } from "./history.js";
import { addMisses, explainMisses } from "./misses.js";
import { KEYS } from "./keys.js";
import { PACES } from "./speed.js";
import { WIDGETS, placeClasses } from "./places.js";
import { DRILLS } from "./warmup.js";
import { TINTS, showHex } from "./tint.js";
import { ACCENT_CLASSES, accentClass } from "./accent.js";
import { CELLS, calendar, monthLabels, describeDay, firstDay, overview } from "./activity.js";

let layout;
/** Values already on screen; every write is a network message, so unchanged ones are skipped. */
const shown = new Map();

function hud() {
    if (!layout?.IsValid()) {
        [layout] = Entities.FindByName("arena_hud");
        shown.clear();
        forgetCalendar();
    }
    return layout instanceof CustomHudLayout ? layout : undefined;
}

function setClass(slot, panel, name, on) {
    const key = `${slot}/${panel}.${name}`;
    if (!hud() || shown.get(key) === on) return;
    shown.set(key, on);
    hud().SetHasClassForPlayer(slot, panel, name, on);
}

function setText(slot, panel, name, value) {
    const key = `${slot}/${panel}:${name}`, text = String(value);
    if (!hud() || shown.get(key) === text) return;
    shown.set(key, text);
    hud().SetDialogVariableStringForPlayer(slot, panel, name, text);
}

/** For panels that have one class out of many: only the old and the new one are sent. */
function swapClass(slot, panel, kind, name) {
    const key = `${slot}/${panel}#${kind}`, previous = shown.get(key);
    if (!hud() || previous === name) return;
    if (previous) setClass(slot, panel, previous, false);
    if (name) setClass(slot, panel, name, true);
    shown.set(key, name);
}

/** Shade each calendar cell has on screen. Kept apart from `shown`: hundreds of cells that never change should not cost a message each. */
let cells, markedCell;
/** Day in the first cell. Kept from drawing until the click, so a click after midnight still means the day it shows. */
let shownFrom = 0;

function forgetCalendar() {
    cells = Array(CELLS).fill(0);
    markedCell = undefined;
}
forgetCalendar();

const milliseconds = (value) => (value ? `${value} ms` : "-");

export const isLayout = (entity) => entity === hud();

export function forgetScreen(slot) {
    for (const key of [...shown.keys()]) if (key.startsWith(`${slot}/`)) shown.delete(key);
    hud()?.ResetForPlayer(slot);
    forgetCalendar();
}

/** Closing the menu also ends the placing, which only borrows its screen. */
export function showMenu(slot, open) {
    setClass(slot, "menu", "Open", open);
    showEditor(slot, false);
}

/** While panels are being placed the menu stays open underneath, so the game keeps waiting and the mouse stays free. */
export function showEditor(slot, open) {
    setClass(slot, "skin", "Editing", open);
    if (open) {
        for (const { id, sample } of WIDGETS) if (sample) setText(slot, id, id, sample);
        // The samples take the place of notes that may still be on screen, and must not come back when the editor closes.
        setClass(slot, "points", "Loss", false);
        pointsUntil = bannerUntil = 0;
    }
    updateCapture(slot);
}
/** The bar covers some of the places, so it can step aside. */
export const flipEditorBar = (slot) => setClass(slot, "editor", "Low", shown.get(`${slot}/editor.Low`) !== true);
export const isEditing = (slot) => shown.get(`${slot}/skin.Editing`) === true;

export function drawPicked(slot, picked) {
    for (const { id } of WIDGETS) {
        setClass(slot, `frame_${id}`, "Picked", id === picked);
        setClass(slot, `pick__${id}`, "Selected", id === picked);
    }
}

export function showPage(slot, page) {
    for (const p of PAGES) {
        setClass(slot, `page_${p}`, "Open", p === page);
        setClass(slot, `tab__${p}`, "Selected", p === page);
    }
}

export function showResults(slot, open) {
    setClass(slot, "results", "Open", open);
    updateCapture(slot);
}

export const isMenuOpen = (slot) => shown.get(`${slot}/menu.Open`) === true;
export const isResultsOpen = (slot) => shown.get(`${slot}/results.Open`) === true;

function updateCapture(slot) {
    const wanted = isMenuOpen(slot) || isResultsOpen(slot);
    for (const { id } of WIDGETS) setClass(slot, id, "Covered", wanted && !isEditing(slot));
    if (hud() && hud().IsInputCaptureEnabled(slot) !== wanted) hud().SetInputCaptureEnabled(slot, wanted);
}

export function drawSettings(slot, settings) {
    for (const [key, options] of Object.entries(CHOICES))
        for (const o of options) setClass(slot, `set__${key}__${o.id}`, "Selected", key === "movement" ? settings.movement.includes(o.id) : settings[key] === o.id);
    for (const name of ACCENT_CLASSES) setClass(slot, "skin", name, name === accentClass(settings));
    for (const key of TOGGLES) for (const state of ["on", "off"]) setClass(slot, `rule__${key}__${state}`, "Selected", settings[key] === (state === "on"));
    for (let n = BOTS.min; n <= BOTS.max; n++) setClass(slot, `bots__${n}`, "Selected", n === settings.bots);
    for (let n = GRID_TARGETS.min; n <= GRID_TARGETS.max; n++) setClass(slot, `targets__${n}`, "Selected", n === settings.gridTargets);
    setClass(slot, "skin", "GridOn", isGrid(settings));
    setClass(slot, "zen", "Selected", settings.zen);
    for (const k of KNIVES) setClass(slot, `knife__${k.id}`, "Selected", settings.knife === k.id);
    setText(slot, "summary", "weapon", choice(settings, "weapon").label);
    const [count, noun] = isGrid(settings) ? [settings.gridTargets, "target"] : [settings.bots, "bot"], movement = isGrid(settings) || goalOf(settings) === "warmup" ? "" : `${movementText(settings)}, `;
    setText(slot, "summary", "setup", `${count} ${noun}${count === 1 ? "" : "s"}, ${movement}${goalTitle(settings).toLowerCase()}`);
    const target = TARGETS[settings.goal];
    if (target) {
        setText(slot, "target", "title", target.title);
        setText(slot, "target", "target", targetText(settings));
    }
    // The warm-up brings its own movements, so their order takes the place of the choice. In zen there are no drills, and their length goes with them.
    setClass(slot, "target", "Unused", !target || (settings.goal === "warmup" && goalOf(settings) !== "warmup"));
    setClass(slot, "movement", "Unused", goalOf(settings) === "warmup");
    setClass(slot, "drills", "Unused", goalOf(settings) !== "warmup");
    for (let n = DRILLS.min; n <= DRILLS.max; n++) setClass(slot, `drills__${n}`, "Selected", n <= settings.drills);
    setClass(slot, "tints", "Unused", settings.atmosphere !== "mono");
    for (const t of TINTS) setClass(slot, `tint__${t.id}`, "Selected", settings.tint === t.hex);
    drawHex(slot, settings.tint);
    for (const { id } of WIDGETS) {
        const place = settings.places[id], [column, line] = place ? placeClasses(id, place) : [];
        setClass(slot, `frame_${id}`, "Placed", place !== undefined);
        swapClass(slot, `frame_${id}`, "column", column);
        swapClass(slot, `frame_${id}`, "line", line);
    }
    const visible = feedback(settings);
    setClass(slot, "skin", "ZenOn", visible.isCalm);
    setClass(slot, "stats", "Minimal", visible.hud === "minimal");
    setClass(slot, "stats", "Hidden", visible.hud === "off");
    setClass(slot, "points", "Off", visible.points === "off");
    setClass(slot, "keys", "Off", visible.keys === "off");
    setClass(slot, "gauge", "Off", visible.gauge === "off");
    setClass(slot, "reminder", "Off", visible.reminder === "off");
}

export const drawHex = (slot, typed) => setText(slot, "hex", "hex", showHex(typed));

export function drawStats(slot, summary, clock) {
    setText(slot, "stats", "clock", formatTime(clock));
    for (const key of ["score", "kills", "kpm", "headshots", "accuracy", "streak"]) setText(slot, "stats", key, summary[key]);
    setText(slot, "stats", "reaction", milliseconds(summary.reaction));
}

const POINTS_TIME = 0.7, BANNER_TIME = 2.2;
let pointsUntil = 0, bannerUntil = 0;

/** Short note under the crosshair that says what just changed the score. */
export function showPoints(slot, points, reason, now) {
    if (!points) return;
    setText(slot, "points", "points", `${points > 0 ? "+" : ""}${points}  ${reason}`);
    setClass(slot, "points", "Loss", points < 0);
    setClass(slot, "points", "Shown", true);
    pointsUntil = now + POINTS_TIME;
}

/** Announces the next drill of the warm-up. */
export function showBanner(slot, text, now) {
    setText(slot, "banner", "banner", text);
    setClass(slot, "banner", "Shown", true);
    bannerUntil = now + BANNER_TIME;
}

export function updateNotes(slot, now) {
    if (now >= pointsUntil) setClass(slot, "points", "Shown", false);
    if (now >= bannerUntil) setClass(slot, "banner", "Shown", false);
}

export function drawKeys(slot, pawn) {
    for (const { id, input } of KEYS) setClass(slot, `key_${id}`, "Down", pawn.IsInputPressed(CSInputs[input]));
}

/** Without a pace the number stays white: a knife is never inaccurate. */
export function drawGauge(slot, speed, pace) {
    setText(slot, "gauge", "gauge", Math.round(speed));
    for (const name of PACES) setClass(slot, "gauge", name, name === pace);
}

function drawMisses(slot, panel, misses) {
    const { shares, tip } = explainMisses(misses), hasMisses = misses.some(Boolean);
    for (const [cause, share] of Object.entries(shares)) setText(slot, panel, cause, hasMisses ? `${share}%` : "-");
    setClass(slot, panel, "NoMisses", !hasMisses);
    setText(slot, panel, "tip", tip);
}

/** Panorama scripts and inline styles are off limits, so every bar height is a style class. */
export function drawHistory(slot, runs, currentMisses) {
    chart(runs).forEach((height, i) => {
        for (let step = 0; step <= CHART_STEPS; step++) setClass(slot, `bar_${i}`, `H${step}`, step === height);
    });
    const average = averageRuns(runs);
    setClass(slot, "history", "Empty", average.runs === 0);
    setText(slot, "history", "runs", average.runs);
    for (const key of ["best", "kpm"]) setText(slot, "history", key, average[key] || "-");
    for (const key of ["headshots", "accuracy"]) setText(slot, "history", key, average.runs ? `${average[key]}%` : "-");
    setText(slot, "history", "reaction", milliseconds(average.reaction));
    drawMisses(slot, "history", addMisses([...(runs ?? []).map((r) => r.misses), currentMisses]));
}

export function drawResults(slot, { title, summary, score, best, isRecord }) {
    setText(slot, "results", "title", title);
    setText(slot, "results", "score", score);
    setText(slot, "results", "best", best);
    setText(slot, "results", "time", formatTime(summary.elapsed));
    for (const key of ["kills", "kpm", "headshots", "accuracy", "bestStreak", "escapes"]) setText(slot, "results", key.toLowerCase(), summary[key]);
    setText(slot, "results", "reaction", milliseconds(summary.reaction));
    const hasHits = Object.values(summary.zones).some(Boolean);
    for (const [zone, share] of Object.entries(summary.zones)) setText(slot, "results", zone, hasHits ? `${share}%` : "-");
    drawMisses(slot, "results", summary.misses);
    setClass(slot, "results", "Record", isRecord);
}

/** Points per drill; empty for every other goal. */
export function drawStages(slot, scores) {
    setClass(slot, "results", "HasStages", scores.length > 0);
    for (let i = 0; i < DRILLS.max; i++) {
        setClass(slot, `stage_${i}`, "Unused", i >= scores.length);
        if (i < scores.length) setText(slot, `stage_${i}`, "score", scores[i]);
    }
}

export function drawDay(slot, days, cell) {
    setText(slot, "calendar", "day", describeDay(days, shownFrom + cell));
    if (markedCell !== undefined && markedCell !== cell) setClass(slot, `day__${markedCell}`, "Selected", false);
    setClass(slot, `day__${cell}`, "Selected", true);
    markedCell = cell;
}

/** Relies on ResetForPlayer having cleared the panel once, see forgetScreen. */
export function drawCalendar(slot, days, today) {
    shownFrom = firstDay(today);
    calendar(days, today).forEach((level, i) => {
        if (level === cells[i]) return;
        if (cells[i]) setClass(slot, `day__${i}`, cells[i] < 0 ? "Future" : `L${cells[i]}`, false);
        if (level) setClass(slot, `day__${i}`, level < 0 ? "Future" : `L${level}`, true);
        cells[i] = level;
    });
    monthLabels(today).forEach((name, i) => setText(slot, `month_${i}`, "month", name));
    for (const [key, value] of Object.entries(overview(days, today))) setText(slot, "calendar", key, value);
    drawDay(slot, days, today - shownFrom);
}
