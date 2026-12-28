import { BOTS, CHOICES, GRID_TARGETS, KNIVES, TOGGLES } from "../src/settings.js";
import { CHART_BARS } from "../src/history.js";
import { CAUSES } from "../src/misses.js";
import { KEYS } from "../src/keys.js";
import { DRILLS, stageOf } from "../src/warmup.js";
import { TINTS, HEX_KEYS } from "../src/tint.js";
import { WEEKS, WEEKDAYS, SHADES } from "../src/activity.js";
import { ACCENTS, ATMOSPHERE_ACCENTS } from "../src/accent.js";
import { recentUpdates } from "../src/updates.js";
import { PLACES, WIDGETS } from "../src/places.js";

const RULES = { armor: "Armor", headshot: "Headshot only", noreload: "No reload" };
const TABS = { training: "Training", arena: "Arena", loadout: "Loadout", progress: "Progress", calendar: "Calendar", display: "Display", updates: "Updates" };
const KNIVES_PER_ROW = Math.ceil(KNIVES.length / 3);
const isSidearm = (w) => ["deagle", "p2000", "usps", "glock", "p250"].includes(w.id), isSmg = (w) => ["mp9", "mac10"].includes(w.id);

const button = (id, label, cls) => `<Button id="${id}" class="${cls}"><Label text="${label}" /></Button>`;
const word = (id, label) => button(id, label, "Choice");
const words = (key) => CHOICES[key].map((o) => word(`set__${key}__${o.id}`, o.label)).join("");
/** For the one setting that takes several answers. The boxes say so, because a filled word looks like the only choice. */
const ticks = (key) => CHOICES[key].map((o) => `<Button id="set__${key}__${o.id}" class="Tick"><Panel class="TickBox"><Image class="TickMark" src="s2r://panorama/images/icons/ui/check.vsvg" /></Panel><Label text="${o.label}" /></Button>`).join("");
/** One setting per line: its name on the left, everything it can be on the right, without boxes around any of it. */
const row = (name, body, { id = "", cls = "" } = {}) => `<Panel${id && ` id="${id}"`} class="Row ${cls}"><Label class="RowName" text="${name}" /><Panel class="Choices">${body}</Panel></Panel>`;
const range = ({ min, max }) => Array.from({ length: max - min + 1 }, (_, i) => min + i);
const tile = (id, { label, icon }, cls) => `<Button id="${id}" class="Tile ${cls}"><Image class="TileIcon" src="s2r://panorama/images/icons/equipment/${icon}.vsvg" /><Label class="TileLabel" text="${label}" /></Button>`;
const tiles = (list, prefix, cls) => `<Panel class="Tiles">${list.map((o) => tile(`${prefix}${o.id}`, o, cls)).join("")}</Panel>`;
const heading = (title, aside = "") => `<Panel class="Heading"><Label class="HeadingText" text="${title}" />${aside && `<Label class="Aside" text="${aside}" />`}</Panel>`;
const page = (name, ...body) => `<Panel id="page_${name}" class="Page">${body.join("\n\t\t\t\t\t\t")}</Panel>`;
const stat = (name, label, suffix = "") =>
    `<Panel class="Stat Stat_${name}"><Label class="StatValue" text="{s:${name}}${suffix}" /><Label class="StatLabel" text="${label}" /></Panel>`;
const misses = `<Panel class="Averages">${CAUSES.map((c) => stat(c.id, c.label)).join("")}</Panel><Label class="Tip" text="{s:tip}" />`;
/** Hidden while targets on a grid take the place of the bots. */
const botsOnly = (...body) => `<Panel class="Section BotsOnly">${body.join("")}</Panel>`;
const swatch = (id, label, cls) => `<Button id="${id}" class="Swatch ${cls}"><Label text="${label}" /></Button>`;
const hexPad = `<Panel id="hex" class="HexCode"><Label text="{s:hex}" /></Panel>${[...HEX_KEYS, "back"].map((k) => button(`hex__${k}`, k === "back" ? "Del" : k, "HexKey")).join("")}`;
const weeks = Array.from({ length: WEEKS }, (_, w) => `<Panel class="Week"><Panel id="month_${w}" class="Month"><Label text="{s:month}" /></Panel>${WEEKDAYS.map((_, d) => `<Button id="day__${w * 7 + d}" class="Day" />`).join("")}</Panel>`).join("");
const weekdays = `<Panel class="Weekdays">${WEEKDAYS.map((name, d) => `<Label class="Weekday" text="${d % 2 ? "" : name}" />`).join("")}</Panel>`;
const legend = `<Panel class="Legend"><Label text="Less" /><Panel class="Day" />${SHADES.map((_, i) => `<Panel class="Day L${i + 1}" />`).join("")}<Label text="More" /></Panel>`;
const keyRow = (...ids) => `<Panel class="KeyRow">${KEYS.filter((k) => ids.includes(k.id)).map((k) => `<Panel id="key_${k.id}" class="Key Key_${k.id}"><Label text="${k.label}" /></Panel>`).join("")}</Panel>`;
const sheet = (id, body) => `<Panel id="${id}" class="Sheet"><Panel class="Inner">${body}</Panel>`;

/** Moves with its place on the screen. The panel inside keeps its own style until the player has chosen one. */
const frame = (id, cls, body) => `<Panel id="frame_${id}" class="Frame Frame_${id}" hittest="false"><Panel id="${id}" class="Widget ${cls}" hittest="false">${body}</Panel></Panel>`;
const cells = Array.from({ length: PLACES.rows }, (_, r) => `<Panel class="CellRow">${Array.from({ length: PLACES.columns }, (_, c) => `<Button id="cell__${c}__${r}" class="Cell" />`).join("")}</Panel>`).join("");
const editor = `<Panel id="editor" class="Editor"><Panel class="Cells">${cells}</Panel><Panel class="EditorBar"><Label class="Hint" text="Pick one, then click where it should go" /><Panel class="Choices">${WIDGETS.map((w) => word(`pick__${w.id}`, w.label)).join("")}</Panel><Panel class="Choices">${word("editor_done", "Done")}${word("editor_reset", "Reset all")}${word("editor_flip", "Move this bar")}</Panel></Panel></Panel>`;

/** Generated from the option list, so the menu can never offer something the script does not understand. */
export function layoutXml(updates = recentUpdates()) {
    const target = `${button("target__muchless", "-10", "Step")}${button("target__less", "-1", "Step")}<Panel class="Counter"><Label text="{s:target}" /></Panel>${button("target__more", "+1", "Step")}${button("target__muchmore", "+10", "Step")}`;
    const bars = Array.from({ length: CHART_BARS }, (_, i) => `<Panel id="bar_${i}" class="Bar${i === CHART_BARS - 1 ? " Newest" : ""}" />`).join("");
    const pictures = CHOICES.atmosphere.map((a) => `<Button id="set__atmosphere__${a.id}" class="Picture"><Image class="PictureImage" src="file://{images}/custom_game/atmosphere_${a.id}.png" /><Label class="PictureLabel" text="${a.label}" /></Button>`).join("");
    const rifles = CHOICES.weapon.filter((w) => !isSidearm(w) && !isSmg(w)), others = [...CHOICES.weapon.filter(isSidearm), ...CHOICES.weapon.filter(isSmg)];
    return `<root>
	<styles>
		<include src="file://{resources}/styles/custom_game/arena.css" />
	</styles>
	<Panel class="Root" hittest="false">
	<Panel id="skin" class="Skin" hittest="false">
		${frame("stats", "Stats", `${stat("score", "Score")}${stat("clock", "Time")}${stat("kills", "Kills")}${stat("kpm", "Kills/min")}${stat("headshots", "Headshots", "%")}${stat("accuracy", "Accuracy", "%")}${stat("reaction", "Reaction")}${stat("streak", "Streak")}`)}
		${frame("points", "Points", `<Label class="PointsText" text="{s:points}" />`)}
		${frame("banner", "Banner", `<Label text="{s:banner}" />`)}
		${frame("reminder", "Reminder", `<Label text="USE (E): menu" />`)}
		${frame("keys", "Keys", `${keyRow("w")}${keyRow("a", "s", "d")}${keyRow("duck", "walk", "jump")}${keyRow("fire", "aim")}`)}
		${frame("gauge", "Gauge", `<Label class="GaugeValue" text="{s:gauge}" /><Label class="GaugeUnit" text="u/s" />`)}
		${editor}

		${sheet("menu", `
				<Panel class="Top">
					<Panel class="Logo"><Image class="LogoPart" src="file://{images}/custom_game/logo_letters.svg" /><Image class="LogoPart LogoMark" src="file://{images}/custom_game/logo_mark.svg" /></Panel>
					<Panel class="Tabs">${Object.entries(TABS).filter(([id]) => id !== "updates" || updates.length).map(([id, label]) => button(`tab__${id}`, label, "Tab")).join("")}</Panel>
					${button("menu_close", "Close", "Close")}
				</Panel>
				<Panel class="Pages">
					${page("training",
                        row("Goal", words("goal"), { cls: "Calms" }),
                        row("{s:title}", target, { id: "target", cls: "Calms" }),
                        row("Bots", range(BOTS).map((n) => word(`bots__${n}`, n)).join(""), { cls: "BotsOnly" }),
                        row("Targets at once", range(GRID_TARGETS).map((n) => word(`targets__${n}`, n)).join(""), { cls: "GridOnly" }),
                        row("Grid", words("grid"), { cls: "GridOnly" }),
                        row("Target size", words("ball"), { cls: "GridOnly" }),
                        row("Movement", ticks("movement"), { id: "movement", cls: "BotsOnly" }),
                        row("Drills", `${range(DRILLS).map((n) => word(`drills__${n}`, n)).join("")}<Label class="Aside" text="${[0, 1, 2, 3].map((i) => stageOf(i).label).join(", ").toLowerCase()}, repeat" />`, { id: "drills" }),
                        row("Speed", words("speed"), { cls: "BotsOnly" }),
                        row("Spawn protection", words("protection"), { cls: "BotsOnly" }),
                        row("Your team", words("team")),
                        row("Characters", words("look"), { cls: "BotsOnly" }),
                        ...TOGGLES.map((t) => row(RULES[t], word(`rule__${t}__on`, "On") + word(`rule__${t}__off`, "Off"), t === "noreload" ? {} : { cls: "BotsOnly" })))}
					${page("arena",
                        `<Panel class="Pictures">${pictures}</Panel>`,
                        `<Panel id="tints" class="Tints">${heading("Arena color", "or type #RRGGBB in chat")}<Panel class="Swatches">${TINTS.map((t) => swatch(`tint__${t.id}`, t.label, `Tint_${t.id}`)).join("")}</Panel><Panel class="HexRow">${hexPad}</Panel></Panel>`,
                        row("Bots come from", words("sector"), { cls: "BotsOnly" }),
                        row("Your position", words("platform"), { cls: "BotsOnly" }),
                        row("Covers", words("covers"), { cls: "BotsOnly" }))}
					${page("loadout",
                        heading("Rifles"), tiles(rifles, "set__weapon__", "WeaponTile"),
                        heading("Pistols and SMGs"), tiles(others, "set__weapon__", "WeaponTile"),
                        ...(KNIVES.length > 1 ? [heading("Knife"), ...[0, 1, 2].map((r) => tiles(KNIVES.slice(r * KNIVES_PER_ROW, (r + 1) * KNIVES_PER_ROW), "knife__", "KnifeTile"))] : []))}
					${page("progress", `<Panel id="history" class="History">
							${heading("Your last runs with these settings")}
							<Panel class="Averages">${stat("runs", "Runs")}${stat("best", "Best kills/min")}${stat("kpm", "Avg kills/min")}${stat("headshots", "Headshots")}${stat("accuracy", "Accuracy")}${stat("reaction", "Reaction")}</Panel>
							${heading("Kills per minute", "newest run on the right")}
							<Panel class="ChartArea"><Panel class="Chart">${bars}</Panel><Label class="ChartEmpty" text="No runs with these settings yet." /></Panel>
							<Label class="ChartText" text="A run counts from 10 kills on. Timed runs count when you finish them." />
							${botsOnly(heading("Where your misses go"), misses)}
						</Panel>`)}
					${page("calendar", `<Panel id="calendar" class="History">
							${heading("Your last year in the arena")}
							<Panel class="Averages">${stat("active", "Days played")}${stat("time", "Time played")}${stat("frags", "Kills")}${stat("current", "Day streak")}${stat("longest", "Longest streak")}</Panel>
							<Panel class="Weeks">${weekdays}${weeks}</Panel>
							<Panel class="CalendarFoot"><Label class="DayText" text="{s:day}" />${legend}</Panel>
							<Label class="ChartText" text="Click a day to see it. Only time spent shooting counts; the shade changes at ${SHADES.slice(1, -1).join(", ")} and ${SHADES.at(-1)} minutes." />
						</Panel>`)}
					${page("display",
                        row("Statistics", words("hud"), { cls: "Calms" }),
                        row("Points per kill", words("points"), { cls: "Calms" }),
                        row("Pressed keys", words("keys"), { cls: "Calms" }),
                        row("Your speed", words("gauge"), { cls: "Calms" }),
                        row("Menu reminder", words("reminder"), { cls: "Calms" }),
                        row("Hit sound", words("hitsound"), { cls: "Calms" }),
                        row("Bullet marks", words("impacts"), { cls: "Calms" }),
                        row("Positions", word("editor_open", "Move things on the screen")),
                        heading("Menu color", "Atmosphere changes with the arena, the others are the HUD colors of the game"),
                        `<Panel class="Swatches Accents">${ACCENTS.map((a) => swatch(`set__accent__${a.id}`, a.label, `Ac_${a.id}`)).join("")}</Panel>`)}
					${updates.length ? page("updates", ...updates.map((u) => heading(u.title, u.date) + u.notes.map((n) => `<Label class="Note" text="${n}" />`).join(""))) : ""}
				</Panel>`)}
			<Panel class="Foot">
				<Panel class="FootRow">
					${button("menu_start", "START", "Primary")}
					<Button id="zen" class="Zen"><Panel class="ZenText"><Label class="ZenName" text="ZEN" /><Label class="ZenNote" text="No score, no clock, no sounds, no warnings." /></Panel><Panel class="Switch"><Panel class="Knob" /></Panel></Button>
				</Panel>
				<Panel class="HintRow">
					<Label class="Hint" text="USE (E): menu     !r in chat: restart     !zen in chat: Zen" />
					<Panel id="summary" class="Summary"><Label class="Hint" text="{s:weapon}, {s:setup}" /></Panel>
				</Panel>
			</Panel>
		</Panel>

		${sheet("results", `
				<Label class="Subtitle" text="{s:title}" />
				<Label class="Score" text="{s:score}" />
				<Panel class="BestLine"><Label class="RecordTag" text="NEW BEST" /><Label class="BestText" text="{s:best}" /></Panel>
				<Panel class="ResultStats">
					${stat("time", "Time")}${stat("kills", "Kills")}${stat("kpm", "Kills/min")}${stat("headshots", "Headshots", "%")}${stat("accuracy", "Accuracy", "%")}${stat("reaction", "Reaction")}${stat("beststreak", "Best streak")}${stat("escapes", "Escaped")}
				</Panel>
				<Panel class="Stages">${heading("Points per drill")}<Panel class="Averages">${range(DRILLS).map((n) => `<Panel id="stage_${n - 1}" class="Stat"><Label class="StatValue" text="{s:score}" /><Label class="StatLabel" text="${stageOf(n - 1).label}" /></Panel>`).join("")}</Panel></Panel>
				${botsOnly(heading("Where your hits landed"), `<Panel class="Averages">${stat("head", "Head")}${stat("body", "Body")}${stat("limbs", "Arms and legs")}</Panel>`, heading("Where your misses went"), misses)}`)}
			<Panel class="Foot"><Panel class="FootRow">${button("results_again", "PLAY AGAIN", "Primary")}${button("results_menu", "Settings", "Ghost")}</Panel></Panel>
		</Panel>
	</Panel>
	</Panel>
</root>
`;
}

/** Text on the accent has to stay readable: dark on light colours, white on dark ones. */
const inkOn = (hex) => {
    const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
    return r * 0.299 + g * 0.587 + b * 0.114 > 125 ? "#14110f" : "#ffffff";
};
const FILLED = [".Choice.Selected", ".Tick.Selected .TickBox", ".Tile.Selected", ".Primary", ".Bar.Newest", ".Key.Down", ".RecordTag", ".Day.L1", ".Day.L2", ".Day.L3", ".Day.L4"];
const ON_FILL = [".Choice.Selected Label", ".Tile.Selected .TileLabel", ".Primary Label", ".Key.Down Label", ".RecordTag"];
const COLORED = [".Tab.Selected Label", ".Stat_score .StatValue", ".PointsText", ".Tip"];

/** Inline styles are off limits for a map, so every accent is a class on the "skin" panel with its own set of rules. */
export function accentCss() {
    const colors = [...Object.entries(ATMOSPHERE_ACCENTS), ...ACCENTS.filter((a) => a.hex).map((a) => [a.id, a.hex])];
    const rule = (id, selectors, body) => `${selectors.map((s) => `.Accent_${id} ${s}`).join(",\n")} { ${body} }`;
    return `${colors.flatMap(([id, hex]) => [
        rule(id, FILLED, `background-color: #${hex};`),
        rule(id, ON_FILL, `color: ${inkOn(hex)};`),
        rule(id, COLORED, `color: #${hex};`),
        rule(id, [".LogoMark"], `wash-color: #${hex};`),
        rule(id, [".Tile.Selected .TileIcon", ".TickMark"], `wash-color: ${inkOn(hex)};`),
        rule(id, [".Picture.Selected"], `border: 3px solid #${hex};`),
    ]).join("\n")}\n${ACCENTS.filter((a) => a.hex).map((a) => `.Ac_${a.id} { background-color: #${a.hex}; }\n.Ac_${a.id} Label { color: ${inkOn(a.hex)}; }`).join("\n")}\n`;
}
