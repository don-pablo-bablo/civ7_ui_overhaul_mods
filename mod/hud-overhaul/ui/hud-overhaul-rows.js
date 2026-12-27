// The top bar's pills on two rows: the yields per turn and the victories on
// the first, your settlements, units and the rest on the second, spaced out
// more than one row has room for. On a small screen or with large text,
// pills that do not fit before the top right corner go on another row. The
// player can pick one row instead: every pill in a line, the victories last,
// wrapping only at the top right corner.
//
// The top bar, and the turn and date at the top right, are drawn at the
// player's size for the top bar, from their top corners. The scale goes on
// each one's child, which fills it: the game slides both in with an
// animated transform, which would replace the scale while it runs. The dark strip
// behind the bar and the dock below follow the bar's box rather than what
// is drawn, so each gets a bottom margin of what the size adds or takes
// away, measured again whenever the bar's height changes: a pill that grows
// can wrap onto another row.
//
// The game's five pills sit in the bar and this mod's in the mods' slot at
// its end, a box of its own. The engine has no display: contents, so the
// game's pills move into the slot, before this mod's, and a break that
// takes a whole line starts the second row at the settlements. The engine
// has no flex order either, so the victories pill moves to the end of the
// first row. This mod's pills are put in a fixed order: their scripts load
// in no fixed order. With the mod off, the game's pills go back.
//
// The first row goes up to the turn and date at the top right. The leader
// ribbon hangs below it, so the rows under it stop short of whichever starts
// first. The pills past that go on another row, behind a break of their own.
// A victories pill that does not fit on the first row goes last, rather than
// on a row of its own.
//
// Other mods' pills, such as Chronicles & Myths' Legacy, Glory and Mythic,
// go in the bar after the slot, where they widen the bar past the screen and
// push the turn and date off its edge. They move into the slot at the end of
// the second row, after this mod's pills and before victories only when
// victories go last, as they come after the game's pills in the base game,
// and back with the mod off. hud-overhaul-pills.js draws them
// as pills.
//
// A hidden element in the slot, put there through ModdingRegistry, arranges
// the pills each time the top bar is rebuilt, and again when another mod
// adds a pill to the bar.
//
// The diplomacy screens have a top bar of their own, centred between the
// two leaders' panels. It keeps to the game's pills on one row, as in the
// base game; this mod's would cover the left panel's close button. Its
// leader ribbon is centred below it, so it is not cut short for that.
//
// Its imports are relative (../../core/...), so it must stay one folder
// below the mod root. Log and bail, never throw.

import { ModdingRegistry } from "../../core/ui/modding-registry-handler/modding-registry-handler.js";
import { onCorner } from "./hud-overhaul-corner.js";
import { addOptions, enabled, onEngineEvents, onSize, onTextSize, OPTION_GROUPS, readSettings, setStyle, size, writeSetting } from "./hud-overhaul-settings.js";

const TAG = "[hud-overhaul]";
// Bump on every edit to this file. UI.log then shows which build ran.
const BUILD = "24";
const COMPONENT = "hud-overhaul-rows";
const IN_SLOT = "hud-overhaul-in-slot"; // on the top bar while its pills are in the slot
const TWO = "hud-overhaul-two-rows"; // on the top bar while it has two rows
const SIZED = "hud-overhaul-sized"; // on the top bar while it is drawn at the player's size
const BREAK = "hud-overhaul-row-break";
const VICTORIES = "hud-overhaul-victories";
const GUEST = "hud-overhaul-guest"; // on another mod's pill while it is in the slot
// The game's own pills, in its order.
const GAME = ["YIELD_GOLD", "YIELD_SCIENCE", "YIELD_CULTURE", "YIELD_HAPPINESS", "YIELD_DIPLOMACY"];
// px left clear before the top right corner's turn and date or the ribbon.
const CLEAR = 8;

const rem = (px) => `${(px / 18).toFixed(4)}rem`;

const byIcon = (parent, icon) => [...parent.children].find((child) => child.dataset?.icon === icon);

// Other mods' pills in the bar: whatever is after the slot. The game puts
// its own pills before it, and this mod puts them back there.
const afterSlot = (bar) => {
	const children = [...bar.children];
	const at = children.findIndex((child) => child.id === "yield-banner-mod-slot");
	return at < 0 ? [] : children.slice(at + 1);
};

// This mod's pills in the order they show, the settlements being the game's
// own entry. Their scripts load in no fixed order, and each puts its pill
// in the slot as it loads, so they are put in this order each time.
const ORDER = [
	"hud-overhaul-yield-totals",
	"hud-overhaul-celebration",
	"YIELD_CITIES",
	"hud-overhaul-settlement-cap",
	"hud-overhaul-units",
	"hud-overhaul-happiness",
	"hud-overhaul-trade",
	"hud-overhaul-resources",
	"hud-overhaul-treasure",
	"hud-overhaul-greatworks",
	"hud-overhaul-religion",
	"hud-overhaul-citystates",
	"hud-overhaul-leaders",
	"hud-overhaul-wars",
	VICTORIES,
];

// The diplomacy screens' top bar, the only one that hides its nav help.
const DIPLOMACY = 'panel-yield-banner[display-nav-help="false"]';

// The top bar's size against the mod's own, k. At 1 nothing is scaled.
const styles = (k) => `
${COMPONENT} { display: none; }
${[...ORDER.filter((name) => !name.startsWith("YIELD_")), `.${BREAK}`].map((name) => `${DIPLOMACY} ${name}`).join(",\n")} { display: none; }
panel-yield-banner.${IN_SLOT} #yield-banner-mod-slot { flex-wrap: wrap; }
panel-yield-banner.${IN_SLOT} .${BREAK} { flex-basis: 100%; width: 100%; height: 0; }
/* More room between the pills, which two rows have to spare. */
panel-yield-banner.${TWO} #yield-banner-mod-slot yield-bar-entry { margin-right: ${rem(8)}; }
/* Other mods' pills too, named to outrank hud-overhaul-pills.js. */
.harness panel-yield-banner.${TWO} .panel-yield__top-bar-content #yield-banner-mod-slot .${GUEST} { margin-right: ${rem(8)}; }
${
	k === 1
		? ""
		: `panel-yield-banner.${SIZED} > .panel-yield__top-bar-content { transform: scale(${k}); transform-origin: 0 0; }
.harness panel-system-bar > fxs-hslot { transform: scale(${k}); transform-origin: 100% 0; }`
}
`;

// The player's choice of rows: 1 or 2.
function rows() {
	return readSettings().topBarRows === 1 ? 1 : 2;
}

// Bottom margins that make the bar's and the corner's boxes take the space
// they are drawn in, or none. Their own boxes are not scaled, their
// children are.
function fitBoxes(banner, on) {
	const k = on ? size("topBar") : 1;
	for (const part of [banner, document.querySelector(".harness panel-system-bar")]) {
		if (!part) continue;
		const extra = k === 1 ? "" : `${(part.getBoundingClientRect().height * (k - 1)).toFixed(2)}px`;
		if (part.style.marginBottom !== extra) part.style.marginBottom = extra;
	}
}

// Puts the pills in their rows, each in its place, or with the mod off the
// game's pills back on their own. Only those out of place move, the rest of
// the slot after them in its own order.
function arrange(slot) {
	const bar = slot.parentElement;
	const banner = slot.closest("panel-yield-banner");
	if (!bar || !banner) return;
	const on = enabled();
	const two = on && rows() === 2;
	// The diplomacy screens' bar is centred, so it keeps the game's size.
	const diplomacy = banner.getAttribute("display-nav-help") === "false";
	banner.classList.toggle(IN_SLOT, on);
	banner.classList.toggle(TWO, two);
	banner.classList.toggle(SIZED, on && !diplomacy);
	const find = (name) => (name.startsWith("YIELD_") ? byIcon(slot, name) : slot.querySelector(name));
	const game = GAME.map((icon) => byIcon(bar, icon) ?? byIcon(slot, icon)).filter((pill) => pill);
	// Other mods' pills, in the slot or new in the bar, in the order they came.
	// The diplomacy screens' bar keeps them as the game does.
	const guests = [...slot.children].filter((child) => child.classList.contains(GUEST));
	if (on && !diplomacy) guests.push(...afterSlot(bar));
	let wanted;
	if (on) {
		const room = rooms(slot);
		let lines;
		if (two) {
			// The yields per turn and the victories, then the settlements and
			// the rest. Victories too wide for the first row would take a row
			// of their own: they go last instead.
			const yields = ["hud-overhaul-yield-totals", "hud-overhaul-celebration"].map(find);
			const victories = find(VICTORIES);
			const first = [...game, ...yields, victories].filter((element) => element);
			const last = width(first) > room.first;
			const rest = ORDER.filter((name) => !name.startsWith("hud-overhaul-yield-totals") && name !== "hud-overhaul-celebration" && name !== VICTORIES).map(find);
			lines = [[...game, ...yields, last ? null : victories], [...rest, ...guests, last ? victories : null]];
		} else {
			// One row: the game's pills, then this mod's in order.
			lines = [[...game, ...ORDER.filter((name) => name !== VICTORIES).map(find), ...guests, find(VICTORIES)]];
		}
		lines = split(lines.map((line) => line.filter((element) => element)), room, (element) => width([element]));
		// A break before each row after the first, those there already first.
		const gaps = [...slot.querySelectorAll(`.${BREAK}`)];
		wanted = lines.flatMap((line, index) => (index ? [gaps.shift() ?? newBreak(), ...line] : line));
		for (const gap of gaps) gap.remove();
		hold(slot, room, Math.max(0, ...lines.map(width)), wanted.filter((element) => element.className === BREAK));
		for (const line of lines) line.forEach(watch);
	} else {
		// Each of the game's pills back before the slot, in order.
		for (const pill of game) if (pill.parentElement !== bar || pill.nextSibling !== slot) bar.insertBefore(pill, slot);
		// Other mods' pills back after it.
		for (const guest of guests) {
			guest.classList.remove(GUEST);
			bar.appendChild(guest);
		}
		for (const gap of slot.querySelectorAll(`.${BREAK}`)) gap.remove();
		slot.style.maxWidth = "";
		for (const name of ["flex", "width", "marginRight"]) slot.style[name] = "";
		wanted = ORDER.map(find);
	}
	wanted = wanted.filter((element) => element);
	if (on) for (const guest of guests) guest.classList.add(GUEST);
	wanted.forEach((element, index) => {
		const here = slot.children[index];
		if (here !== element) slot.insertBefore(element, here ?? null);
	});
	if (!diplomacy) fitBoxes(banner, on);
}

// A computed length in px. The engine gives those set in rem as rem.
function px(length) {
	const value = parseFloat(length) || 0;
	return `${length}`.endsWith("rem") ? value * (parseFloat(getComputedStyle(document.documentElement).fontSize) || 18) : value;
}

// The width a row of these takes on screen: each one's box and side
// margins, the margins scaled as the bar is.
function width(elements) {
	const k = size("topBar");
	return elements.reduce((sum, element) => {
		const box = element.getBoundingClientRect();
		if (!box.width) return sum;
		const style = getComputedStyle(element);
		return sum + box.width + (px(style.marginLeft) + px(style.marginRight)) * k;
	}, 0);
}

// Makes the slot, and the breaks in it, as wide as its widest row. The game
// keeps the bar's own box within the screen, which below 100% size is drawn
// narrower than that, so the pills would wrap before they reach the corner.
// A right margin takes back what the smaller size does not use, or the bar
// would push the corner off the screen. The breaks need the width itself:
// the engine does not follow the slot's with a percentage.
function hold(slot, room, widest, gaps) {
	const k = size("topBar");
	const wide = room.first === Infinity ? 0 : Math.floor((Math.min(widest, room.first) + CLEAR / 2) / k);
	slot.style.flex = wide ? "none" : "";
	slot.style.width = wide ? `${wide}px` : "";
	slot.style.marginRight = wide && k < 1 ? `${(wide * (k - 1)).toFixed(2)}px` : "";
	for (const gap of gaps) {
		gap.style.flexBasis = slot.style.width;
		gap.style.width = slot.style.width;
	}
}

function newBreak() {
	const gap = document.createElement("div");
	gap.className = BREAK;
	return gap;
}

// Splits each of these rows into as many as its pills need: the bar's first
// row has room.first, every later one room.rest.
function split(lines, room, widthOf) {
	const out = [];
	for (const line of lines) {
		let row = [];
		let used = 0;
		for (const element of line) {
			const wide = widthOf(element);
			if (row.length && used + wide > (out.length ? room.rest : room.first)) {
				out.push(row);
				row = [];
				used = 0;
			}
			row.push(element);
			used += wide;
		}
		if (row.length) out.push(row);
	}
	return out;
}

// The width on screen of the bar's first row and of the rest. The first
// sits above the leader ribbon, so it goes up to the turn and date. The rest
// stop at whichever starts first, that or the ribbon. A bar still at an
// older, wider width can push both off the screen's right edge, so each is
// measured from where its box ends, which belongs at that edge. The bar's
// own slide in from the left is taken out the same way. Infinity with
// nothing there, or in the diplomacy screens. Sets the slot's width to the
// first row's, with half of CLEAR to spare so that rounding wraps nothing
// more; hold sets the width it takes. The slot's own box is not scaled, so its width is divided by that.
function rooms(slot) {
	const none = { first: Infinity, rest: Infinity };
	slot.style.maxWidth = "";
	if (slot.closest("panel-yield-banner")?.getAttribute("display-nav-help") === "false") return none;
	const upTo = (edges) => (edges.length ? Math.max(200, Math.floor(Math.min(...edges) - left - CLEAR)) : Infinity);
	const system = document.querySelector(".harness panel-system-bar");
	const corner = system?.querySelector(".ps-content-wrapper");
	const holder = system?.parentElement;
	const strip = holder?.parentElement?.getBoundingClientRect();
	const end = strip?.right ?? 0;
	// The slot's place once the bar has slid in from the left.
	const banner = slot.closest("panel-yield-banner");
	const left = slot.getBoundingClientRect().left - (banner && strip ? banner.getBoundingClientRect().left - strip.left : 0);
	const pushed = (element) => element.getBoundingClientRect().right - end;
	const edges = corner ? [corner.getBoundingClientRect().left - pushed(system)] : [];
	const first = upTo(edges);
	for (const plate of document.querySelectorAll(".harness panel-diplo-ribbon .diplo-ribbon-outer")) {
		const box = plate.getBoundingClientRect();
		if (box.width > 0) edges.push(box.left - (holder ? pushed(holder) : 0));
	}
	if (first !== Infinity) slot.style.maxWidth = `${Math.floor((first + CLEAR / 2) / size("topBar"))}px`;
	return { first, rest: upTo(edges) };
}

// Each one on screen, for the mod's switch and the screen to rearrange.
const attached = new Set();
const updateAll = () => {
	for (const element of attached) element.onUpdate();
};

// The rows are split by the pills' widths, so a pill that changes width
// arranges them again, on the next frame. Each is watched once: watching it
// again would report it again, without end.
const watched = new WeakSet();
let frame = 0;
const pillSizes = new ResizeObserver(() => {
	if (frame) return;
	frame = requestAnimationFrame(() => {
		frame = 0;
		updateAll();
	});
});
function watch(pill) {
	if (watched.has(pill)) return;
	watched.add(pill);
	pillSizes.observe(pill);
}

class Rows extends Component {
	onUpdate = () => {
		try {
			if (this.Root.parentElement) arrange(this.Root.parentElement);
		} catch (error) {
			console.error(`${TAG} rows: ${error}`);
		}
	};

	onAttach() {
		super.onAttach();
		attached.add(this);
		const banner = this.Root.closest("panel-yield-banner");
		if (banner && banner.getAttribute("display-nav-help") !== "false") {
			this.resized = new ResizeObserver(() => {
				try {
					fitBoxes(banner, enabled());
				} catch (error) {
					console.error(`${TAG} rows: ${error}`);
				}
			});
			this.resized.observe(banner);
		}
		// Another mod's pill put in the bar, after the slot.
		const bar = this.Root.parentElement?.parentElement;
		if (bar) {
			this.added = new MutationObserver((changes) => {
				if (changes.some((change) => [...change.addedNodes].some((node) => afterSlot(bar).includes(node)))) this.onUpdate();
			});
			this.added.observe(bar, { childList: true });
		}
		this.onUpdate();
		// After the rest of the bar and the ribbon are drawn, and again once
		// the bar has slid in: measured while it moves, its place is off.
		requestAnimationFrame(() => requestAnimationFrame(this.onUpdate));
		setTimeout(this.onUpdate, 1000);
		this.stopEvents = onEngineEvents(EVENTS, this.onUpdate, ["PlayerTurnActivated"]);
	}

	onDetach() {
		this.stopEvents?.();
		this.resized?.disconnect();
		this.added?.disconnect();
		attached.delete(this);
		super.onDetach();
	}
}

// A turn, or meeting a leader, which widens the ribbon.
const EVENTS = ["PlayerTurnActivated", "DiplomacyMeetMajors"];

const CHOICES = [
	{ label: "LOC_HUD_OVERHAUL_OPTION_ROWS_ONE", value: 1 },
	{ label: "LOC_HUD_OVERHAUL_OPTION_ROWS_TWO", value: 2 },
];

function addOption() {
	return addOptions(
		OPTION_GROUPS.TOP_BAR,
		(OptionType) => [
			{
				type: OptionType.Dropdown,
				id: "hud-overhaul-option-rows",
				label: "LOC_HUD_OVERHAUL_OPTION_ROWS",
				description: "LOC_HUD_OVERHAUL_OPTION_ROWS_DESCRIPTION",
				dropdownItems: CHOICES,
				initListener: (info) => {
					info.selectedItemIndex = CHOICES.findIndex((choice) => choice.value === rows());
				},
				updateListener: (info, index) => {
					try {
						writeSetting("topBarRows", CHOICES[index]?.value ?? 2);
					} catch (error) {
						console.error(`${TAG} rows: cannot save setting: ${error}`);
					}
					updateAll();
				},
			},
		],
		"rows",
	);
}

const restyle = () => setStyle("hud-overhaul-rows", styles(size("topBar")));

try {
	restyle();
	Controls.define(COMPONENT, { createInstance: Rows });
	ModdingRegistry.add({ parentID: "panel-yield-banner", componentTag: COMPONENT, modSlot: "yield-banner-mod-slot" });
	// A top bar already on screen has asked for its mod elements before this
	// loaded, so it gets one now. Later ones ask for themselves.
	const slot = document.getElementById("yield-banner-mod-slot");
	if (slot && !slot.querySelector(COMPONENT)) slot.appendChild(document.createElement(COMPONENT));
	// The whole mod's switch marks <html>; follow it. Turned back on, the
	// game lays out the new row break before the stylesheet is back, and
	// never again, so the rows run together: a frame later a new one goes in.
	const rebreak = () => {
		for (const gap of document.querySelectorAll(`.${BREAK}`)) gap.remove();
		updateAll();
	};
	new MutationObserver(() => {
		updateAll();
		requestAnimationFrame(() => requestAnimationFrame(rebreak));
	}).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
	// The room at the top right changes with the screen and the text size;
	// after the text size, a frame later, once the ribbon has redrawn.
	window.addEventListener("resize", updateAll);
	onTextSize(() => requestAnimationFrame(() => requestAnimationFrame(updateAll)));
	// A new size, measured once it is drawn.
	onSize(["topBar"], () => {
		restyle();
		requestAnimationFrame(() => requestAnimationFrame(updateAll));
	});
	// A piece of the corner hidden or shown, measured once it is drawn.
	onCorner(() => requestAnimationFrame(() => requestAnimationFrame(updateAll)));
	addOption().catch((error) => console.error(`${TAG} rows: option not added: ${error}`));
	console.error(`${TAG} rows loaded, civ7lab:build rows ${BUILD}`);
} catch (error) {
	console.error(`${TAG} rows: ${error}`);
}
