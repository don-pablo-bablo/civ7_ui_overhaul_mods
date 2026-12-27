// The options that hide the turn number, the date, the clock and the Legends
// icon at the top right, to leave the pills more room. The age's icon goes
// with the date. The help and menu buttons always stay. The full mod has no
// option for the Legends icon: hud-overhaul-layout.js always hides it.
//
// The game's own elements (base-standard/ui/system-bar/panel-system-bar.js)
// are hidden by a stylesheet, so the game goes on updating them and the off
// switch brings them back. hud-overhaul-rows.js measures the corner again
// through onCorner.
//
// Imports nothing from the game, so the browser mock can draw it.

import { addOptions, OPTION_GROUPS, readSettings, setStyle, writeSetting } from "./hud-overhaul-settings.js";
import { FULL } from "./hud-overhaul-edition.js";

const TAG = "[hud-overhaul]";
// Bump on every edit to this file. UI.log then shows which build ran.
const BUILD = "2";

const rem = (px) => `${(px / 18).toFixed(4)}rem`;

// The pieces in the order they show: [piece, its setting, option text, its
// description].
const ALL_PIECES = [
	["turn", "hideTurn", "LOC_HUD_OVERHAUL_OPTION_CORNER_TURN", "LOC_HUD_OVERHAUL_OPTION_CORNER_TURN_DESCRIPTION"],
	["date", "hideDate", "LOC_HUD_OVERHAUL_OPTION_CORNER_DATE", "LOC_HUD_OVERHAUL_OPTION_CORNER_DATE_DESCRIPTION"],
	["clock", "hideClock", "LOC_HUD_OVERHAUL_OPTION_CORNER_CLOCK", "LOC_HUD_OVERHAUL_OPTION_CORNER_CLOCK_DESCRIPTION"],
	["legends", "hideLegends", "LOC_HUD_OVERHAUL_OPTION_CORNER_LEGENDS", "LOC_HUD_OVERHAUL_OPTION_CORNER_LEGENDS_DESCRIPTION"],
];
const PIECES = FULL ? ALL_PIECES.filter(([piece]) => piece !== "legends") : ALL_PIECES;

// The rules that hide the pieces in `hidden`, { turn, date, clock, legends },
// and the bars between them that no longer part anything. "" with none.
// Named by the harness to outrank hud-overhaul-layout.js, which in the full
// mod puts a bar either side of the clock.
export function styles(hidden, full = FULL) {
	const corner = ".harness panel-system-bar";
	const text = `${corner} .ps-content-wrapper > .font-title`;
	const rules = [];
	const hide = (...selectors) => rules.push(`${selectors.join(",\n")} { display: none; }`);
	if (hidden.turn && hidden.date) hide(text, `${corner} #ps-clock::before`);
	else if (hidden.turn) hide(`${text} > .ps-turn-number`, `${text} > .mx-2`);
	else if (hidden.date) hide(`${text} > .mx-2`, `${text} > .ps-turn-age`, `${text} > .ps-turn-age-icon`);
	if (hidden.legends) hide(`${corner} #metaprogression`);
	if (hidden.clock) {
		hide(`${corner} #ps-clock`);
		// The turn and date take the clock's place beside the buttons.
		rules.push(`${text} { margin-right: 0; }`);
		if (full) rules.push(`${text}::after { content: "|"; margin: 0 ${rem(6)}; }`);
	}
	return rules.join("\n");
}

// Mock only: a fixture is { label, html }, html being a whole
// .harness.
export function render(fixture) {
	const frame = document.createElement("div");
	frame.innerHTML = fixture.html;
	return frame;
}

const CORNER_EVENT = "hud-overhaul-corner";

// Calls back after the player hides or shows a piece.
export function onCorner(callback) {
	window.addEventListener(CORNER_EVENT, callback);
}

function apply() {
	const settings = readSettings();
	const hidden = Object.fromEntries(PIECES.map(([piece, setting]) => [piece, settings[setting] === true]));
	setStyle("hud-overhaul-corner", styles(hidden) || null);
}

function addOption() {
	return addOptions(
		OPTION_GROUPS.TOP_BAR,
		(OptionType) =>
			PIECES.map(([piece, setting, label, description]) => ({
				type: OptionType.Checkbox,
				id: `hud-overhaul-option-corner-${piece}`,
				label,
				description,
				initListener: (info) => {
					info.currentValue = readSettings()[setting] === true;
				},
				updateListener: (info, value) => {
					info.currentValue = !!value;
					try {
						writeSetting(setting, !!value);
					} catch (error) {
						console.error(`${TAG} corner: cannot save setting: ${error}`);
					}
					apply();
					window.dispatchEvent(new CustomEvent(CORNER_EVENT));
				},
			})),
		"corner",
	);
}

if (typeof engine !== "undefined") {
	try {
		apply();
		addOption().catch((error) => console.error(`${TAG} corner: option not added: ${error}`));
		console.error(`${TAG} corner loaded, civ7lab:build corner ${BUILD}`);
	} catch (error) {
		console.error(`${TAG} corner: ${error}`);
	}
}
