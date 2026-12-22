import { CHOICES, KNIVES, TOGGLES } from "../src/settings.js";
import { CHART_BARS } from "../src/history.js";
import { CAUSES } from "../src/misses.js";
import { KEYS } from "../src/keys.js";
import { STAGES } from "../src/warmup.js";
import { TINTS, HEX_KEYS } from "../src/tint.js";

const TOGGLE_CARDS = {
    armor: ["Armor + helmet", "Bots take more hits"],
    headshot: ["Headshot only", "Body shots do nothing"],
    noreload: ["No reload", "The magazine never runs dry"],
};
const TABS = { training: "TRAINING", arena: "ARENA", loadout: "LOADOUT", progress: "PROGRESS", display: "DISPLAY" };
const isSidearm = (w) => ["deagle", "usps", "glock", "p250"].includes(w.id), isSmg = (w) => ["mp9", "mac10"].includes(w.id);

const button = (id, label, cls) => `<Button id="${id}" class="${cls}"><Label class="ButtonText" text="${label}" /></Button>`;
/** Option with a one-line explanation, so nobody has to guess what a word means. */
const card = (id, label, note = "") => `<Button id="${id}" class="Option"><Label class="OptionLabel" text="${label}" /><Label class="OptionNote" text="${note}" /></Button>`;
const cards = (key) => CHOICES[key].map((o) => card(`set__${key}__${o.id}`, o.label, o.note)).join("");
const tile = (id, { label, icon }, cls) => `<Button id="${id}" class="Tile ${cls}"><Image class="TileIcon" src="s2r://panorama/images/icons/equipment/${icon}.vsvg" /><Label class="TileLabel" text="${label}" /></Button>`;
const weapons = (list) => list.map((w) => tile(`set__weapon__${w.id}`, w, "WeaponTile")).join("");
const section = (title, body, cls = "", id = "") => `<Panel${id && ` id="${id}"`} class="Section ${cls}"><Label class="SectionTitle" text="${title}" /><Panel class="Items">${body}</Panel></Panel>`;
const pair = (...sections) => `<Panel class="Pair">${sections.join("")}</Panel>`;
const page = (name, ...body) => `<Panel id="page_${name}" class="Page">${body.join("\n\t\t\t\t\t\t")}</Panel>`;
const stat = (name, label, suffix = "") =>
    `<Panel class="Stat Stat_${name}"><Label class="StatValue" text="{s:${name}}${suffix}" /><Label class="StatLabel" text="${label}" /></Panel>`;
const misses = `<Panel class="Averages">${CAUSES.map((c) => stat(c.id, c.label, "%")).join("")}</Panel><Label class="Tip" text="{s:tip}" />`;
const swatch = (o) => `<Button id="tint__${o.id}" class="Swatch Tint_${o.id}"><Label class="SwatchLabel" text="${o.label}" /></Button>`;
const hexPad = `<Panel id="hex" class="HexCode"><Label text="{s:hex}" /></Panel>${[...HEX_KEYS, "back"].map((k) => button(`hex__${k}`, k === "back" ? "DEL" : k, "HexKey")).join("")}`;
const keyRow = (...ids) => `<Panel class="KeyRow">${KEYS.filter((k) => ids.includes(k.id)).map((k) => `<Panel id="key_${k.id}" class="Key Key_${k.id}"><Label text="${k.label}" /></Panel>`).join("")}</Panel>`;

/** Generated from the option list, so the menu can never offer something the script does not understand. */
export function layoutXml() {
    const bots = `${button("bots__less", "-", "Step")}<Panel id="bots_value" class="Counter"><Label text="{s:bots}" /></Panel>${button("bots__more", "+", "Step")}`;
    const target = `${button("target__muchless", "--", "Step")}${button("target__less", "-", "Step")}<Panel class="Counter"><Label text="{s:target}" /></Panel>${button("target__more", "+", "Step")}${button("target__muchmore", "++", "Step")}`;
    const bars = Array.from({ length: CHART_BARS }, (_, i) => `<Panel id="bar_${i}" class="Bar" />`).join("");
    const pictures = CHOICES.atmosphere.map((a) => `<Button id="set__atmosphere__${a.id}" class="Picture"><Image class="PictureImage" src="file://{images}/custom_game/atmosphere_${a.id}.png" /><Label class="PictureLabel" text="${a.label}" /></Button>`).join("");
    return `<root>
	<styles>
		<include src="file://{resources}/styles/custom_game/arena.css" />
	</styles>
	<Panel class="Root" hittest="false">
		<Panel id="stats" class="Stats" hittest="false">
			${stat("score", "SCORE")}${stat("clock", "TIME")}${stat("kills", "KILLS")}${stat("kpm", "KPM")}${stat("headshots", "HS", "%")}${stat("accuracy", "ACC", "%")}${stat("reaction", "REACT MS")}${stat("streak", "STREAK")}
		</Panel>

		<Panel id="points" class="Points" hittest="false"><Label class="PointsText" text="{s:points}" /></Panel>
		<Panel id="banner" class="Banner" hittest="false"><Label text="{s:banner}" /></Panel>
		<Panel id="keys" class="Keys" hittest="false">${keyRow("w")}${keyRow("a", "s", "d")}${keyRow("duck", "walk", "jump")}${keyRow("fire", "aim")}</Panel>

		<Panel id="menu" class="Overlay" hittest="false">
			<Panel class="Card MenuCard">
				<Panel class="Sidebar">
					<Label class="Title" text="AIM REFLEX" />
					<Panel class="Tabs">${Object.entries(TABS).map(([id, label]) => button(`tab__${id}`, label, "Tab")).join("")}</Panel>
					<Panel id="summary" class="Summary"><Label class="SummaryWeapon" text="{s:weapon}" /><Label class="SummarySetup" text="{s:setup}" /></Panel>
					${button("menu_start", "START", "Primary")}
					${button("menu_close", "CLOSE", "Ghost")}
					<Label class="Hint" text="Your USE key opens this menu" />
				</Panel>
				<Panel class="Pages">
					${page("training",
                        section("GOAL", cards("goal")),
                        pair(section("{s:title}", target, "Target", "target"), section("NUMBER OF BOTS", bots, "Narrow"), section("BOT SPEED", CHOICES.speed.map((o) => button(`set__speed__${o.id}`, o.label, "Segment")).join(""))),
                        section("BOT MOVEMENT", cards("movement"), "", "movement"),
                        section("RULES", TOGGLES.map((t) => card(`toggle__${t}`, ...TOGGLE_CARDS[t])).join("")))}
					${page("arena",
                        section("ATMOSPHERE", pictures),
                        section("COLOR OF THE MONO ARENA: PICK ONE, ENTER A HEX CODE, OR TYPE #RRGGBB IN CHAT", `${TINTS.map(swatch).join("")}</Panel><Panel class="Items HexRow">${hexPad}`, "", "tints"),
                        pair(section("BOTS COME FROM", cards("sector"), "Wide"), section("YOUR POSITION", cards("platform"))),
                        section("COVERS", cards("covers")))}
					${page("loadout",
                        section("RIFLES", weapons(CHOICES.weapon.filter((w) => !isSidearm(w) && !isSmg(w))), "Tiles"),
                        section("PISTOLS AND SMGS", weapons([...CHOICES.weapon.filter(isSidearm), ...CHOICES.weapon.filter(isSmg)]), "Tiles"),
                        KNIVES.length > 1 ? section("KNIFE", KNIVES.map((k) => tile(`knife__${k.id}`, k, "KnifeTile")).join(""), "Tiles") : "")}
					${page("progress", `<Panel id="history" class="History">
							<Label class="SectionTitle" text="YOUR LAST RUNS WITH THESE SETTINGS" />
							<Panel class="Averages">${stat("runs", "RUNS")}${stat("best", "BEST KPM")}${stat("kpm", "AVERAGE KPM")}${stat("headshots", "HEADSHOTS")}${stat("accuracy", "ACCURACY")}${stat("reaction", "REACTION MS")}</Panel>
							<Label class="SectionTitle" text="KILLS PER MINUTE, NEWEST ON THE RIGHT" />
							<Panel class="Chart">${bars}</Panel>
							<Label class="ChartText" text="A run counts from 10 kills on. Timed runs count when you finish them." />
							<Label class="SectionTitle MissTitle" text="WHERE YOUR MISSES GO" />
							${misses}
						</Panel>`)}
					${page("display",
                        section("STATISTICS BAR", cards("hud")),
                        pair(section("POINTS FOR EVERY KILL", cards("points"), "Wide"), section("PRESSED KEYS", cards("keys"))),
                        section("HIT SOUND", cards("hitsound")))}
				</Panel>
			</Panel>
		</Panel>

		<Panel id="results" class="Overlay" hittest="false">
			<Panel class="Card ResultCard">
				<Label class="Subtitle" text="{s:title}" />
				<Label class="Score" text="{s:score}" />
				<Panel class="BestLine"><Label class="RecordTag" text="NEW BEST" /><Label class="BestText" text="Best {s:best}" /></Panel>
				<Panel class="ResultStats">
					${stat("time", "TIME")}${stat("kills", "KILLS")}${stat("kpm", "KPM")}${stat("headshots", "HS", "%")}${stat("accuracy", "ACC", "%")}${stat("reaction", "REACT MS")}${stat("beststreak", "BEST STREAK")}${stat("escapes", "ESCAPED")}
				</Panel>
				<Panel class="Stages"><Label class="SectionTitle" text="POINTS PER DRILL" /><Panel class="Averages">${STAGES.map((s, i) => stat(`stage_${i}`, s.label)).join("")}</Panel></Panel>
				<Label class="SectionTitle" text="WHERE YOUR HITS LANDED" />
				<Panel class="Averages">${stat("head", "HEAD", "%")}${stat("body", "BODY", "%")}${stat("limbs", "ARMS AND LEGS", "%")}</Panel>
				<Label class="SectionTitle" text="WHERE YOUR MISSES WENT" />
				${misses}
				<Panel class="Footer">${button("results_menu", "SETTINGS", "Ghost")}${button("results_again", "PLAY AGAIN", "Primary")}</Panel>
			</Panel>
		</Panel>
	</Panel>
</root>
`;
}
