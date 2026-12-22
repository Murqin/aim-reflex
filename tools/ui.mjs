import { CHOICES, TOGGLES } from "../src/settings.js";
import { CHART_BARS } from "../src/history.js";

const TITLES = { atmosphere: "Atmosphere", weapon: "Weapon", movement: "Movement", speed: "Speed", sector: "Sector", platform: "Platform", covers: "Covers", goal: "Goal", hud: "HUD", hitsound: "Hit sound" };
const TOGGLE_LABELS = { armor: "Armor + helmet", headshot: "Headshot only", noreload: "No reload" };

const button = (id, label, cls) => `<Button id="${id}" class="${cls}"><Label class="ButtonText" text="${label}" /></Button>`;
const options = (key, cls) => CHOICES[key].map((o) => button(`set__${key}__${o.id}`, o.label, cls)).join("");
const row = (title, body) => `<Panel class="Row"><Label class="RowTitle" text="${title}" /><Panel class="Segments">${body}</Panel></Panel>`;
const stat = (name, label, suffix = "") =>
    `<Panel class="Stat Stat_${name}"><Label class="StatValue" text="{s:${name}}${suffix}" /><Label class="StatLabel" text="${label}" /></Panel>`;

/** Generated from the option list so a new option or mode shows up in the menu without touching the layout. */
export function layoutXml() {
    const rows = Object.keys(CHOICES).filter((k) => k !== "weapon").map((k) => row(TITLES[k], options(k, "Segment")));
    const bots = `${button("bots__less", "-", "Segment Step")}<Panel id="bots_value" class="Counter"><Label text="{s:bots}" /></Panel>${button("bots__more", "+", "Segment Step")}`;
    const knife = `${button("knife__previous", "&lt;", "Segment Step")}<Panel id="knife_value" class="Counter KnifeName"><Label text="{s:knife}" /></Panel>${button("knife__next", "&gt;", "Segment Step")}`;
    const bars = Array.from({ length: CHART_BARS }, (_, i) => `<Panel id="bar_${i}" class="Bar" />`).join("");
    const toggles = TOGGLES.map((k) => button(`toggle__${k}`, TOGGLE_LABELS[k], "Segment")).join("");
    return `<root>
	<styles>
		<include src="file://{resources}/styles/custom_game/arena.css" />
	</styles>
	<Panel class="Root" hittest="false">
		<Panel id="stats" class="Stats" hittest="false">
			${stat("score", "SCORE")}${stat("clock", "TIME")}${stat("kills", "KILLS")}${stat("kpm", "KPM")}${stat("headshots", "HS", "%")}${stat("accuracy", "ACC", "%")}${stat("reaction", "REACT MS")}${stat("streak", "STREAK")}
		</Panel>

		<Panel id="points" class="Points" hittest="false"><Label class="PointsText" text="{s:points}" /></Panel>

		<Panel id="menu" class="Overlay" hittest="false">
			<Panel class="Card MenuCard">
				<Panel class="Header">
					<Panel class="Titles"><Label class="Title" text="AIM REFLEX" /><Label class="Subtitle" text="Changes apply instantly" /></Panel>
					${button("menu_close", "CLOSE", "Ghost")}
				</Panel>
				<Panel class="Columns">
					<Panel class="WeaponColumn"><Label class="RowTitle" text="${TITLES.weapon}" /><Panel class="WeaponGrid">${options("weapon", "Segment Weapon")}</Panel>
						<Panel id="history" class="History"><Panel class="Chart">${bars}</Panel><Label class="ChartText" text="{s:runs}" /></Panel></Panel>
					<Panel class="OptionColumn">
						${row("Knife", knife)}
						${row("Bots", bots)}
						${rows.join("\n\t\t\t\t\t\t")}
						${row("Rules", toggles)}
					</Panel>
				</Panel>
				<Panel class="Footer"><Label class="Hint" text="Press your USE key to open this menu again" />${button("menu_start", "START", "Primary")}</Panel>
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
				<Panel class="Footer">${button("results_menu", "SETTINGS", "Ghost")}${button("results_again", "PLAY AGAIN", "Primary")}</Panel>
			</Panel>
		</Panel>
	</Panel>
</root>
`;
}
