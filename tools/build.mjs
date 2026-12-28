import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { serialize } from "./vmap/dmx.mjs";
import { bundle } from "./bundle.mjs";
import { accentCss, layoutXml } from "./ui.mjs";
import { placesCss } from "../src/places.js";
import { buildArena, mapName, THEMES } from "./vmap/arena.mjs";
import { ATMOSPHERES } from "../src/settings.js";
import { changeNote, UPDATES } from "../src/updates.js";

const ADDON = "aim_reflex_modern";
const CS2 = process.env.CS2_PATH ?? "C:/Program Files (x86)/Steam/steamapps/common/Counter-Strike Global Offensive";
const ROOT = path.resolve(import.meta.dirname, "..");
const BIN = `${CS2}/game/bin/win64`;
const CONTENT = `${CS2}/content/csgo_addons/${ADDON}`;
const GAME = `${CS2}/game/csgo_addons/${ADDON}`;

const SCRIPT = `${CONTENT}/maps/scripts/arena.js`;
const LAYOUT = `${CONTENT}/panorama/layout/custom_game/arena.xml`;
const STYLE = `${CONTENT}/panorama/styles/custom_game/arena.css`;
const POSTPROCESS = ["aim_reflex", "aim_reflex_mono"].map((name) => `${CONTENT}/postprocess/${name}.vpost`);

// Visibility changes nothing visually, so only the final build computes it. 4096 with VRad quality 2 took 57 minutes on an RTX 3060.
const QUALITY = {
    none: ["-nolightcalculations"],
    fast: ["-bakelighting", "-lightmapMaxResolution", "1024", "-lightmapVRadQuality", "0"],
    final: ["-bakelighting", "-lightmapMaxResolution", "2048", "-lightmapVRadQuality", "1", "-vis"],
};

async function run(label, exe, args) {
    const started = Date.now();
    const child = spawn(`${BIN}/${exe}`, args, { cwd: BIN });
    let log = "";
    child.stdout.on("data", (d) => (log += d));
    child.stderr.on("data", (d) => (log += d));
    const status = await new Promise((resolve, reject) => child.on("error", reject).on("close", resolve));
    fs.writeFileSync(`${ROOT}/build/${label}.log`, log);
    const problems = log.split(/\r?\n/).filter((l) => /error|fail|warning|missing/i.test(l) && !/\b0 (failed|errors?|warnings?)/i.test(l));
    if (problems.length) console.log([...new Set(problems)].slice(0, 40).join("\n"));
    console.log(`${label}: exit ${status} in ${((Date.now() - started) / 1000).toFixed(1)}s`);
    if (status !== 0) {
        console.log(log.split(/\r?\n/).slice(-30).join("\n"));
        process.exit(1);
    }
}

/** The menu colours the X of the logo itself, so it needs the two parts apart. */
function writeLogoParts() {
    const dir = `${CONTENT}/panorama/images/custom_game`, logo = fs.readFileSync(`${dir}/logo.svg`, "utf8"), [mark] = logo.match(/<path fill="#ff8a2b"[^>]*\/>/);
    fs.writeFileSync(`${dir}/logo_letters.svg`, logo.replace(mark, ""));
    fs.writeFileSync(`${dir}/logo_mark.svg`, `${logo.match(/^<svg[^>]*>/)[0]}<g transform="translate(0 122)">${mark.replace("#ff8a2b", "#ffffff")}</g></svg>`);
}

/** The game looks for one square icon per map name on its loading screen. All of them show the logo of the menu. */
function writeMapIcons() {
    const logo = fs.readFileSync(`${ROOT}/addon/content/panorama/images/custom_game/logo.svg`, "utf8");
    const [, width, height] = logo.match(/viewBox="0 0 (\S+) (\S+)"/).map(Number), scale = 120 / width;
    const letters = logo.replace(/^<svg[^>]*>|<\/svg>\s*$/g, "");
    const icon = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128"><g transform="translate(4 ${(128 - height * scale) / 2}) scale(${scale})">${letters}</g></svg>\n`;
    for (const { map } of ATMOSPHERES) fs.writeFileSync(`${CONTENT}/panorama/images/map_icons/map_icon_${map}.svg`, icon);
}

/** The colour grading starts from the template Valve installs with the tools. It is read from there because the file is not ours to publish. */
function writePostprocess() {
    const template = (name) => fs.readFileSync(`${CS2}/content/csgo_addons/addon_template/postprocess/${name}.vpost`, "utf8");
    const linear = template("basic_linear_post"), exact = linear.replace(/m_flWhitePoint = [\d.]+/, "m_flWhitePoint = 1.489");
    // With this white point the colour code picked in the menu comes out unchanged on screen.
    if (exact === linear) throw new Error("basic_linear_post.vpost no longer has the expected white point");
    fs.mkdirSync(path.dirname(POSTPROCESS[0]), { recursive: true });
    [template("xxx_mapname_xxx"), exact].forEach((text, i) => fs.writeFileSync(POSTPROCESS[i], text));
}

function sync(isRelease) {
    fs.cpSync(`${ROOT}/addon/content`, CONTENT, { recursive: true });
    fs.cpSync(`${ROOT}/addon/game`, GAME, { recursive: true });
    writeMapIcons();
    writeLogoParts();
    writePostprocess();
    for (const f of [SCRIPT, LAYOUT]) fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(LAYOUT, layoutXml());
    // The accents go in front, so that the hand-written rules win where both apply. The places have to win themselves.
    fs.writeFileSync(STYLE, accentCss() + fs.readFileSync(STYLE, "utf8") + placesCss());
    const script = bundle(`${ROOT}/src/main.js`), marker = "const IS_RELEASE = false";
    if (!script.includes(marker)) throw new Error(`release.js no longer contains "${marker}"`);
    fs.writeFileSync(SCRIPT, isRelease ? script.replace(marker, "const IS_RELEASE = true") : script);
}

async function compileAssets() {
    // A changed picture is not noticed: it is only compiled along with a layout that is itself out of date. So both results are removed.
    for (const dir of ["images", "layout"].filter((d) => fs.existsSync(`${GAME}/panorama/${d}`)))
        for (const d of fs.readdirSync(`${GAME}/panorama/${dir}`, { recursive: true, withFileTypes: true }))
            if (/\.(vsvg|vxml)_c$/.test(d.name)) fs.rmSync(path.join(d.parentPath, d.name));
    const list = fs.readdirSync(`${ROOT}/addon/content`, { recursive: true, withFileTypes: true })
        .filter((d) => d.isFile() && /\.(js|xml|css|vmat|wav|vsndevts|vmdl|vpcf)$/.test(d.name))
        .map((d) => path.join(CONTENT, path.relative(`${ROOT}/addon/content`, d.parentPath), d.name));
    fs.writeFileSync(`${ROOT}/build/assets.txt`, [SCRIPT, LAYOUT, ...POSTPROCESS, ...list].join("\n"));
    await run("assets", "resourcecompiler.exe", ["-nop4", "-game", `${CS2}/game/csgo`, "-filelist", path.normalize(`${ROOT}/build/assets.txt`)]);
}

async function compileMap(quality, theme) {
    const name = mapName(theme), text = `${ROOT}/build/${name}.kv2.vmap`, vmap = `${CONTENT}/maps/${name}.vmap`;
    fs.mkdirSync(path.dirname(vmap), { recursive: true });
    fs.writeFileSync(text, serialize("vmap", 40, buildArena(theme)));
    await run("dmxconvert", "dmxconvert.exe", ["-i", text, "-o", vmap, "-oe", "binary"]);
    await run("map", "resourcecompiler.exe", [
        "-threads", "14", "-fshallow", "-maxtextureres", "256", "-dxlevel", "110", "-quiet", "-unbufferedio", "-noassert",
        "-i", path.normalize(vmap), "-world", ...QUALITY[quality], "-phys", "-nav", "-gridnav",
        "-breakpad", "-nop4", "-retail", "-outroot", path.normalize(`${CS2}/game`),
    ]);
}

const isRelease = process.argv.includes("--release");
const [target = "all", quality = "fast", theme = "day"] = process.argv.slice(2).filter((a) => a !== "--release");
if (!["all", "assets", "map"].includes(target) || !QUALITY[quality] || !THEMES[theme]) {
    console.error("usage: build.mjs [all|assets|map] [none|fast|final] [day|sakura|night|mono] [--release]");
    process.exit(2);
}
fs.mkdirSync(`${ROOT}/build`, { recursive: true });
sync(isRelease);
// Ready to paste into the upload form, so that the Workshop and the menu say the same.
if (isRelease && UPDATES.length) fs.writeFileSync(`${ROOT}/build/changenote.txt`, changeNote(UPDATES[0]));
// One after the other: the map compiler builds missing materials too and would write the same files.
if (target !== "map") await compileAssets();
if (target !== "assets") await compileMap(quality, theme);
