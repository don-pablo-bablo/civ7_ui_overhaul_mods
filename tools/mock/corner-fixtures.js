// Cases for the top right corner's mock: the captured top bar on one row,
// 1920px wide, beside the turn, date and clock with each choice of pieces
// hidden. Browser only, never loaded in game.
//
// The corner is the game's own markup (panel-system-bar.html.js), with the
// few rules of the game's stylesheets it relies on. The pills wrap where the
// corner starts, as hud-overhaul-rows.js makes the first row. The leader
// ribbon, which can stop the rows below it sooner, is not drawn.
import { styles } from "../../mod/hud-overhaul/ui/hud-overhaul-corner.js";
import { CAPTURED } from "./captured.js";
import "./pills-fixtures.js"; // the pills' stylesheets and stand-ins

// The full mod's rules for the corner, from its layout stylesheet.
const LAYOUT = (CAPTURED.styles["hud-overhaul-styles"].match(/^\s*panel-system-bar [^{}]*\{[^{}]*\}/gm) ?? []).join("\n");

const CSS = `
.corner-mock { width: 1920px; background: #11100c; color: #e5d2ac; }
.corner-mock .top-row { display: flex; align-items: flex-start; justify-content: space-between; }
.corner-mock .hud-overhaul-mock-bar { flex: 1 1 0; min-width: 0; width: auto; height: auto; min-height: 32px; }
.corner-mock .hud-overhaul-mock-bar .fxs-hslot { height: auto; }
.corner-mock #yield-banner-mod-slot { flex-wrap: wrap; }
.corner-mock panel-system-bar { flex: none; margin-left: 8px; font: 1rem/1 Georgia, "Times New Roman", serif; white-space: nowrap; }
.corner-mock .ps-content-wrapper { display: flex; align-items: center; height: 30px; }
.corner-mock .font-title { display: flex; align-items: center; margin-right: 2.2222rem; }
.corner-mock .mx-2 { margin: 0 0.4444rem; }
.corner-mock .ps-turn-age-icon { width: 1.5556rem; height: 1.5556rem; margin-left: 0.3333rem; border-radius: 50%; background: #bfb39a; }
.corner-mock #ps-icons { display: flex; align-items: center; }
.corner-mock #metaprogression { width: 1.7778rem; margin-left: 0.6667rem; font-size: 0.8rem; }
.corner-mock .ps-btn { width: 2.5556rem; height: 1.6667rem; display: flex; align-items: center; justify-content: center; }
`;

// Each case is a 1920px screen, shrunk to the window so that the corner is
// in view. The page's own margins take the rest. Scaled as drawn rather than
// zoomed, which rounds the text and moves where the pills wrap; the margins
// take back the space the full size held.
const MARGINS = 80;
function fitWindow() {
	const k = Math.min(1, (document.documentElement.clientWidth - MARGINS) / 1920);
	for (const screen of document.querySelectorAll(".corner-mock")) {
		screen.style.transform = `scale(${k})`;
		screen.style.transformOrigin = "0 0";
		screen.style.marginRight = `${1920 * (k - 1)}px`;
		screen.style.marginBottom = `${screen.offsetHeight * (k - 1)}px`;
	}
}
// The page draws the cases after this loads, which changes its height.
new ResizeObserver(fitWindow).observe(document.body);
window.addEventListener("resize", fitWindow);

// The captured pills on one row: no break, the victories last.
function oneRow() {
	const holder = document.createElement("div");
	holder.innerHTML = CAPTURED.topBar.replace(/ src="(blp|fs):[^"]*"/g, "");
	const slot = holder.querySelector("#yield-banner-mod-slot");
	slot.style.maxWidth = "";
	slot.querySelector(".hud-overhaul-row-break")?.remove();
	const victories = slot.querySelector("hud-overhaul-victories");
	if (victories) slot.append(victories);
	return holder.innerHTML;
}

const corner = `<panel-system-bar><div class="ps-content-wrapper">
<div class="font-title"><div class="ps-turn-number">Turn: 16</div><div class="mx-2">|</div><div class="ps-turn-age">700 CE</div><div class="ps-turn-age-icon"></div></div>
<div id="ps-clock">9:30 PM</div>
<div id="ps-icons"><div id="metaprogression">2K</div><div class="ps-btn ps-bar-civilopedia">?</div><div class="ps-btn ps-bar-pause"><span class="ps-btn-icon">&#9776;</span></div></div>
</div></panel-system-bar>`;

let count = 0;
// Each case's rules are kept to it by its own class on the harness.
function make(full, label, hidden) {
	const name = `corner-case-${count++}`;
	const own = (css) => css.replaceAll(".harness panel-system-bar", `.${name} panel-system-bar`);
	const layout = full ? LAYOUT.replace(/(^|,)(\s*)panel-system-bar /gm, `$1$2.${name} panel-system-bar `) : "";
	const rules = own(styles(hidden, full));
	return {
		label: `${full ? "HUD Overhaul" : "Top Bar and Tooltips"}: ${label}`,
		html: `<style>${CSS}${layout}\n${rules}</style><div class="harness corner-mock ${name}"><div class="top-row"><panel-yield-banner class="hud-overhaul-mock-bar">${oneRow()}</panel-yield-banner>${corner}</div></div>`,
	};
}

const [turn, date, clock, legends] = [true, true, true, true];
const CASES = [
	["nothing hidden, as now", {}],
	["date hidden", { date }],
	["clock hidden", { clock }],
	["turn hidden", { turn }],
	["Legends icon hidden", { legends }],
	["date and Legends icon hidden", { date, legends }],
	["only the turn left", { date, clock, legends }],
	["only the date left", { turn, clock, legends }],
	["only the clock left", { turn, date, legends }],
	["all hidden", { turn, date, clock, legends }],
];

// The full mod always hides the Legends icon, so it has no cases for it.
export const FIXTURES = [false, true].flatMap((full) => CASES.filter(([label]) => !full || !label.includes("Legends")).map((entry) => make(full, ...entry)));
