import { Entities, CustomHudLayout } from "cs_script/point_script";
import { CHOICES, KNIVES, PAGES, TOGGLES, choice } from "./settings.js";
import { formatTime } from "./stats.js";
import { chart, averageRuns, CHART_STEPS } from "./history.js";

let layout;
/** Values already on screen; every write is a network message, so unchanged ones are skipped. */
const shown = new Map();

function hud() {
    if (!layout?.IsValid()) {
        [layout] = Entities.FindByName("arena_hud");
        shown.clear();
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

export const isLayout = (entity) => entity === hud();

export function forgetScreen(slot) {
    for (const key of [...shown.keys()]) if (key.startsWith(`${slot}/`)) shown.delete(key);
    hud()?.ResetForPlayer(slot);
}

export function showMenu(slot, open) {
    setClass(slot, "menu", "Open", open);
    setClass(slot, "stats", "Covered", open);
    updateCapture(slot);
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
    if (hud() && hud().IsInputCaptureEnabled(slot) !== wanted) hud().SetInputCaptureEnabled(slot, wanted);
}

export function drawSettings(slot, settings) {
    for (const [key, options] of Object.entries(CHOICES))
        for (const o of options) setClass(slot, `set__${key}__${o.id}`, "Selected", settings[key] === o.id);
    for (const key of TOGGLES) setClass(slot, `toggle__${key}`, "Selected", settings[key]);
    for (const k of KNIVES) setClass(slot, `knife__${k.id}`, "Selected", settings.knife === k.id);
    setText(slot, "summary", "weapon", choice(settings, "weapon").label);
    setText(slot, "summary", "setup", `${settings.bots} bots, ${choice(settings, "movement").label.toLowerCase()}, ${choice(settings, "goal").label.toLowerCase()}`);
    setText(slot, "bots_value", "bots", settings.bots);
    setClass(slot, "stats", "Minimal", settings.hud === "minimal");
    setClass(slot, "stats", "Hidden", settings.hud === "off");
    setClass(slot, "points", "Off", settings.hud === "off");
}

export function drawStats(slot, summary, clock) {
    setText(slot, "stats", "clock", formatTime(clock));
    for (const key of ["score", "kills", "kpm", "headshots", "accuracy", "streak"]) setText(slot, "stats", key, summary[key]);
    setText(slot, "stats", "reaction", summary.reaction || "-");
}

const POINTS_TIME = 0.7;
let pointsUntil = 0;

/** Short note under the crosshair that says what just changed the score. */
export function showPoints(slot, points, reason, now) {
    if (!points) return;
    setText(slot, "points", "points", `${points > 0 ? "+" : ""}${points}  ${reason}`);
    setClass(slot, "points", "Loss", points < 0);
    setClass(slot, "points", "Shown", true);
    pointsUntil = now + POINTS_TIME;
}

export function updatePoints(slot, now) {
    if (now >= pointsUntil) setClass(slot, "points", "Shown", false);
}

/** Panorama scripts and inline styles are off limits, so every bar height is a style class. */
export function drawHistory(slot, runs) {
    chart(runs).forEach((height, i) => {
        for (let step = 0; step <= CHART_STEPS; step++) setClass(slot, `bar_${i}`, `H${step}`, step === height);
    });
    const average = averageRuns(runs);
    for (const key of ["runs", "best", "kpm"]) setText(slot, "history", key, average[key]);
    for (const key of ["headshots", "accuracy"]) setText(slot, "history", key, average[key] ? `${average[key]}%` : "-");
    setText(slot, "history", "reaction", average.reaction || "-");
}

export function drawResults(slot, { title, summary, score, best, isRecord }) {
    setText(slot, "results", "title", title);
    setText(slot, "results", "score", score);
    setText(slot, "results", "best", best);
    setText(slot, "results", "time", formatTime(summary.elapsed));
    for (const key of ["kills", "kpm", "headshots", "accuracy", "bestStreak", "escapes"]) setText(slot, "results", key.toLowerCase(), summary[key]);
    setText(slot, "results", "reaction", summary.reaction || "-");
    setClass(slot, "results", "Record", isRecord);
}
