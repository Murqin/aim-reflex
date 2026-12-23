import { CHOICES, KNIVES, TOGGLES } from "../src/settings.js";
import { CHART_BARS } from "../src/history.js";
import { CAUSES } from "../src/misses.js";
import { KEYS } from "../src/keys.js";
import { DRILLS, stageOf } from "../src/warmup.js";
import { TINTS, HEX_KEYS } from "../src/tint.js";
import { WEEKS, WEEKDAYS, SHADES } from "../src/activity.js";

const TOGGLE_CARDS = {
    armor: ["Armor + helmet", "Bots take more hits"],
    headshot: ["Headshot only", "Body shots do nothing"],
    noreload: ["No reload", "The magazine never runs dry"],
};
const TABS = { training: "TRAINING", arena: "ARENA", loadout: "LOADOUT", progress: "PROGRESS", calendar: "CALENDAR", display: "DISPLAY" };
const KNIVES_PER_ROW = Math.ceil(KNIVES.length / 3);
const isSidearm = (w) => ["deagle", "usps", "glock", "p250"].includes(w.id), isSmg = (w) => ["mp9", "mac10"].includes(w.id);

const button = (id, label, cls) => `<Button id="${id}" class="${cls}"><Label class="ButtonText" text="${label}" /></Button>`;
/** Option with a one-line explanation, so nobody has to guess what a word means. */
const card = (id, label, note = "") => `<Button id="${id}" class="Option"><Label class="OptionLabel" text="${label}" /><Label class="OptionNote" text="${note}" /></Button>`;
/** A rule is switched on its own, so it carries a checkbox: plain cards are "pick one". */
const toggle = (id, label, note) => `<Button id="${id}" class="Option Toggle"><Panel class="Check"><Image class="CheckMark" src="s2r://panorama/images/icons/ui/check.vsvg" /></Panel><Panel class="ToggleText"><Label class="OptionLabel" text="${label}" /><Label class="OptionNote" text="${note}" /></Panel></Button>`;
const cards = (key) => CHOICES[key].map((o) => card(`set__${key}__${o.id}`, o.label, o.note)).join("");
const tile = (id, { label, icon }, cls) => `<Button id="${id}" class="Tile ${cls}"><Image class="TileIcon" src="s2r://panorama/images/icons/equipment/${icon}.vsvg" /><Label class="TileLabel" text="${label}" /></Button>`;
const weapons = (list) => list.map((w) => tile(`set__weapon__${w.id}`, w, "WeaponTile")).join("");
const heading = (title, aside = "", cls = "") => `<Panel class="SectionHead ${cls}"><Label class="SectionTitle" text="${title}" />${aside && `<Label class="Aside" text="${aside}" />`}</Panel>`;
const section = (title, body, { cls = "", id = "", aside = "" } = {}) => `<Panel${id && ` id="${id}"`} class="Section ${cls}">${heading(title, aside)}<Panel class="Items">${body}</Panel></Panel>`;
const pair = (...sections) => `<Panel class="Pair">${sections.join("")}</Panel>`;
const page = (name, ...body) => `<Panel id="page_${name}" class="Page">${body.join("\n\t\t\t\t\t\t")}</Panel>`;
const stat = (name, label, suffix = "") =>
    `<Panel class="Stat Stat_${name}"><Label class="StatValue" text="{s:${name}}${suffix}" /><Label class="StatLabel" text="${label}" /></Panel>`;
const misses = `<Panel class="Averages">${CAUSES.map((c) => stat(c.id, c.label)).join("")}</Panel><Label class="Tip" text="{s:tip}" />`;
const swatch = (o) => `<Button id="tint__${o.id}" class="Swatch Tint_${o.id}"><Label class="SwatchLabel" text="${o.label}" /></Button>`;
const hexPad = `<Panel id="hex" class="HexCode"><Label text="{s:hex}" /></Panel>${[...HEX_KEYS, "back"].map((k) => button(`hex__${k}`, k === "back" ? "DEL" : k, "HexKey")).join("")}`;
const weeks = Array.from({ length: WEEKS }, (_, w) => `<Panel class="Week"><Panel id="month_${w}" class="Month"><Label text="{s:month}" /></Panel>${WEEKDAYS.map((_, d) => `<Button id="day__${w * 7 + d}" class="Day" />`).join("")}</Panel>`).join("");
const weekdays = `<Panel class="Weekdays">${WEEKDAYS.map((name, d) => `<Label class="Weekday" text="${d % 2 ? "" : name}" />`).join("")}</Panel>`;
const legend = `<Panel class="Legend"><Label text="Less" /><Panel class="Day" />${SHADES.map((_, i) => `<Panel class="Day L${i + 1}" />`).join("")}<Label text="More" /></Panel>`;
const keyRow = (...ids) => `<Panel class="KeyRow">${KEYS.filter((k) => ids.includes(k.id)).map((k) => `<Panel id="key_${k.id}" class="Key Key_${k.id}"><Label text="${k.label}" /></Panel>`).join("")}</Panel>`;
const drillNumbers = Array.from({ length: DRILLS.max }, (_, i) => i + 1);
const movementLabel = (id) => CHOICES.movement.find((m) => m.id === id).label;
const drills = drillNumbers.map((n) => card(`drills__${n}`, n, movementLabel(stageOf(n - 1).movement))).join("");

/** Generated from the option list, so the menu can never offer something the script does not understand. */
export function layoutXml() {
    const bots = `${button("bots__less", "-", "Step")}<Panel id="bots_value" class="Counter"><Label text="{s:bots}" /></Panel>${button("bots__more", "+", "Step")}`;
    const knives = [0, 1, 2].map((row) => KNIVES.slice(row * KNIVES_PER_ROW, (row + 1) * KNIVES_PER_ROW).map((k) => tile(`knife__${k.id}`, k, "KnifeTile")).join("")).join(`</Panel><Panel class="Items">`);
    const target = `${button("target__muchless", "-10", "Step Leap")}${button("target__less", "-1", "Step Leap")}<Panel class="Counter"><Label text="{s:target}" /></Panel>${button("target__more", "+1", "Step Leap")}${button("target__muchmore", "+10", "Step Leap")}`;
    const bars = Array.from({ length: CHART_BARS }, (_, i) => `<Panel id="bar_${i}" class="Bar" />`).join("");
    const pictures = CHOICES.atmosphere.map((a) => `<Button id="set__atmosphere__${a.id}" class="Picture"><Image class="PictureImage" src="file://{images}/custom_game/atmosphere_${a.id}.png" /><Label class="PictureLabel" text="${a.label}" /></Button>`).join("");
    return `<root>
	<styles>
		<include src="file://{resources}/styles/custom_game/arena.css" />
	</styles>
	<Panel class="Root" hittest="false">
		<Panel id="stats" class="Stats" hittest="false">
			${stat("score", "SCORE")}${stat("clock", "TIME")}${stat("kills", "KILLS")}${stat("kpm", "KILLS/MIN")}${stat("headshots", "HEADSHOTS", "%")}${stat("accuracy", "ACCURACY", "%")}${stat("reaction", "REACTION")}${stat("streak", "STREAK")}
		</Panel>

		<Panel id="points" class="Points" hittest="false"><Label class="PointsText" text="{s:points}" /></Panel>
		<Panel id="banner" class="Banner" hittest="false"><Label text="{s:banner}" /></Panel>
		<Panel id="keys" class="Keys" hittest="false">${keyRow("w")}${keyRow("a", "s", "d")}${keyRow("duck", "walk", "jump")}${keyRow("fire", "aim")}</Panel>

		<Panel id="menu" class="Overlay" hittest="false">
			<Panel class="Card MenuCard">
				<Panel class="Sidebar">
					<Image class="Logo" src="file://{images}/custom_game/logo.svg" />
					<Panel class="Tabs">${Object.entries(TABS).map(([id, label]) => `<Button id="tab__${id}" class="Tab"><Panel class="TabMark" /><Label class="ButtonText" text="${label}" /></Button>`).join("")}</Panel>
					<Panel id="summary" class="Summary"><Label class="SummaryWeapon" text="{s:weapon}" /><Label class="SummarySetup" text="{s:setup}" /></Panel>
					${button("menu_start", "START", "Primary")}
					${button("menu_close", "CLOSE", "Ghost")}
					<Label class="Hint" text="USE (E): menu  |  Chat !r: restart" />
				</Panel>
				<Panel class="Pages">
					${page("training",
                        section("GOAL", cards("goal")),
                        pair(section("{s:title}", target, { cls: "Target", id: "target" }), section("NUMBER OF BOTS", bots, { cls: "Narrow" }), section("BOT SPEED", CHOICES.speed.map((o) => button(`set__speed__${o.id}`, o.label, "Segment")).join(""))),
                        section("BOT MOVEMENT", cards("movement"), { id: "movement" }),
                        section("DRILLS", drills, { id: "drills", aside: "Pick the last one you want to play" }),
                        section("RULES", TOGGLES.map((t) => toggle(`toggle__${t}`, ...TOGGLE_CARDS[t])).join("")),
                        pair(section("YOUR TEAM", cards("team"), { cls: "Wide" }), section("BOT CHARACTERS", cards("look"))))}
					${page("arena",
                        section("ATMOSPHERE", pictures, { aside: "Switching loads another map" }),
                        section("ARENA COLOR", `${TINTS.map(swatch).join("")}</Panel><Panel class="Items HexRow">${hexPad}`, { id: "tints", aside: "Pick one, enter a hex code, or type #RRGGBB in chat" }),
                        pair(section("BOTS COME FROM", cards("sector"), { cls: "Wide" }), section("YOUR POSITION", cards("platform"))),
                        section("COVERS", cards("covers")))}
					${page("loadout",
                        section("RIFLES", weapons(CHOICES.weapon.filter((w) => !isSidearm(w) && !isSmg(w)))),
                        section("PISTOLS AND SMGS", weapons([...CHOICES.weapon.filter(isSidearm), ...CHOICES.weapon.filter(isSmg)])),
                        KNIVES.length > 1 ? section("KNIFE", knives) : "")}
					${page("progress", `<Panel id="history" class="History">
							${heading("YOUR LAST RUNS WITH THESE SETTINGS")}
							<Panel class="Averages">${stat("runs", "RUNS")}${stat("best", "BEST KILLS/MIN")}${stat("kpm", "AVG KILLS/MIN")}${stat("headshots", "HEADSHOTS")}${stat("accuracy", "ACCURACY")}${stat("reaction", "REACTION")}</Panel>
							${heading("KILLS PER MINUTE", "Newest run on the right")}
							<Panel class="ChartArea"><Panel class="Chart">${bars}</Panel><Label class="ChartEmpty" text="{s:empty}" /></Panel>
							<Label class="ChartText" text="A run counts from 10 kills on. Timed runs count when you finish them." />
							${heading("WHERE YOUR MISSES GO", "", "MissTitle")}
							${misses}
						</Panel>`)}
					${page("calendar", `<Panel id="calendar" class="History">
							${heading("YOUR LAST YEAR IN THE ARENA")}
							<Panel class="Averages">${stat("active", "DAYS PLAYED")}${stat("time", "TIME PLAYED")}${stat("frags", "KILLS")}${stat("current", "DAY STREAK")}${stat("longest", "LONGEST STREAK")}</Panel>
							<Panel class="Weeks">${weekdays}${weeks}</Panel>
							<Panel class="CalendarFoot"><Label class="DayText" text="{s:day}" />${legend}</Panel>
							<Label class="ChartText" text="Click a day to see it. Only time spent shooting counts; the shade changes at ${SHADES.slice(1, -1).join(", ")} and ${SHADES.at(-1)} minutes." />
						</Panel>`)}
					${page("display",
                        section("STATISTICS BAR", cards("hud")),
                        pair(section("POINTS FOR EVERY KILL", cards("points"), { cls: "Wide" }), section("PRESSED KEYS", cards("keys"))),
                        pair(section("HIT SOUND", cards("hitsound"), { cls: "Wide" }), section("BULLET MARKS", cards("impacts"))),
                        `<Label class="Notice" text="Zen keeps the screen and the hit sound quiet. Your choices here return with any other goal." />`)}
				</Panel>
			</Panel>
		</Panel>

		<Panel id="results" class="Overlay" hittest="false">
			<Panel class="Card ResultCard">
				<Label class="Subtitle" text="{s:title}" />
				<Label class="Score" text="{s:score}" />
				<Panel class="BestLine"><Label class="RecordTag" text="NEW BEST" /><Label class="BestText" text="{s:best}" /></Panel>
				<Panel class="ResultStats">
					${stat("time", "TIME")}${stat("kills", "KILLS")}${stat("kpm", "KILLS/MIN")}${stat("headshots", "HEADSHOTS", "%")}${stat("accuracy", "ACCURACY", "%")}${stat("reaction", "REACTION")}${stat("beststreak", "BEST STREAK")}${stat("escapes", "ESCAPED")}
				</Panel>
				<Panel class="Stages">${heading("POINTS PER DRILL")}<Panel class="Averages">${drillNumbers.map((n) => `<Panel id="stage_${n - 1}" class="Stat"><Label class="StatValue" text="{s:score}" /><Label class="StatLabel" text="${stageOf(n - 1).label}" /></Panel>`).join("")}</Panel></Panel>
				${heading("WHERE YOUR HITS LANDED")}
				<Panel class="Averages">${stat("head", "HEAD")}${stat("body", "BODY")}${stat("limbs", "ARMS AND LEGS")}</Panel>
				${heading("WHERE YOUR MISSES WENT")}
				${misses}
				<Panel class="Footer">${button("results_menu", "SETTINGS", "Ghost")}${button("results_again", "PLAY AGAIN", "Primary")}</Panel>
			</Panel>
		</Panel>
	</Panel>
</root>
`;
}
