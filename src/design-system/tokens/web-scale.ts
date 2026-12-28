// Web-only non-colour tokens: the desktop type density, layout metrics, motion the browser needs
// (overlays, draw-ons, distances), shadows native has no tier for, and icon sizes. Each group names
// its reason; native values never live here (they come from inputs/native-*.json).

/** Desktop `compact` density (prototype sizes, Linear-like); `comfortable` is native exactly.
 * [size px, line-height px, weight, tracking em]. ADR 0014. */
export const COMPACT_TYPE: Record<string, readonly [number, number, number, number]> = {
	title: [24, 30, 700, -0.01],
	display: [28, 34, 700, -0.0071],
	heading: [20, 26, 700, -0.0083],
	section: [13, 18, 600, 0],
	rowTitle: [14, 20, 600, 0],
	body: [14, 20, 400, 0],
	/** Steps and tips: text read at arm's length, so it keeps close to the phone's size. */
	reading: [16, 24, 400, 0],
	tab: [13, 18, 500, 0],
	subtitle: [13, 18, 400, 0],
	subtitleStrong: [13, 18, 600, 0],
	groupLabel: [12, 16, 600, 0.0077],
	footnote: [12, 16, 400, 0.0077],
	caption: [12, 16, 400, 0.0125],
	diff: [12, 16, 400, 0],
	micro: [11, 14, 600, 0],
}

/** `room`: a room's name at the top of the phone's page. Native's title is 28; ADR 2026-12-27-one-system. */
export const ROOM_TYPE = [34, 40, 700, -0.022] as const

/** `section`: the name over a part of a list (Today, Produce, Everything). On the desktop, its row title's size. */
export const SECTION_TYPE = [20, 26, 680, -0.01] as const

/** The phone's floating bar on the web: a bigger target for the thumb than native's 56. Same ADR. */
export const PHONE_BAR = { height: 66, orbDiameter: 66, gap: 12 } as const

/** `heading`: what a card is about, between the page's title and a row's (a plan's name, a figure). */
export const HEADING_TYPE = [24, 29, 700, -0.0083] as const

/** `micro`: keyboard hints and count badges, never body text. Same in both densities. */
export const MICRO_TYPE = [11, 14, 600, 0] as const

/** Prose that can wrap past two lines (steps, chat replies, ledes). Native ≈ 1.29 is fine at phone
 * measure but tight at desktop measure (better-typography). */
export const PROSE_LEADING = 1.5

/** px. Native bar metrics come from inputs; these are the desktop shell and hit areas. */
export const LAYOUT = {
	"sidebar-width": 240,
	"sidebar-width-narrow": 208,
	"sidebar-width-folded": 60,
	"header-height": 48,
	"table-foot": 40,
	"list-row-height": 44,
	"band-height": 34,
	"nav-item-height": 32,
	"icon-button": 30,
	"text-button": 28,
	"ask-panel-width": 384,
	"touch-target": 44,
	"scroll-bar-lane": 14,
	"chrome-rest-breath": 24,
	"measure-prose": "65ch",
} as const

/** rem. Tailwind resolves w-, min-w-, max-w- and basis- through --spacing-* before --container-*,
 * so the native spacing names (xs…xl) would shadow the stock widths and turn shadcn's
 * `sm:max-w-lg` into 16px. These restore the stock container widths for those four utilities;
 * gaps, padding and margins keep the native spacing. */
export const CONTAINER_WIDTHS = { xs: 20, sm: 24, md: 28, lg: 32, xl: 36 } as const

/** Icon box sizes: about 1.3 × the paired text size (native calibration, tools/icons/README.md). */
export const ICON_SIZES = { xs: 16, sm: 18, md: 20, lg: 22, chrome: 28, hero: 48 } as const

/** ms. Web-only durations, each with one owner (scout motion.md §2.2, §4). */
export const WEB_DURATIONS = {
	hover: 150, // hover washes and link underlines, colour only
	tooltip: 125,
	popover: 160, // menus, selects, popovers: enter
	"popover-exit": 120,
	dialog: 200,
	"dialog-exit": 150,
	sheet: 350, // mobile drawer enter (native sheet)
	"sheet-exit": 250,
	"toast-exit": 200,
	"highlight-hold": 2200,
	shimmer: 1100,
	"cook-zoom": 400,
	"skeleton-grace": 150,
} as const

/** Web-only curves. Native's easeOut / easeInOut and the springs come from inputs. */
export const WEB_EASINGS = {
	enter: "cubic-bezier(0.23, 1, 0.32, 1)", // popovers, toasts, drawers entering: a strong ease-out
	drawer: "cubic-bezier(0.32, 0.72, 0, 1)", // sheets and the mobile push (iOS sheet curve)
	draw: "cubic-bezier(0.77, 0, 0.175, 1)", // pen draw-on: doodles (doodle motion spec)
} as const

/** Movement lives only here, so reduced motion can neutralise all of it in one block. */
export const DISTANCES = {
	"pop-scale": ["0.97", "1"], // popovers, menus, tooltips, dialogs enter from
	"enter-scale-badge": ["0.6", "1"], // a check or glyph appearing (native)
	"icon-scale-from": ["0.25", "1"], // contextual icon swap (better-ui)
	"icon-blur-from": ["4px", "0px"],
	"rise-xs": ["3px", "0px"],
	"rise-sm": ["6px", "0px"],
	rise: ["10px", "0px"],
	"rise-md": ["12px", "0px"],
	"rise-lg": ["14px", "0px"],
	"push-old-x": ["-30%", "0%"],
} as const

/** Reduced motion: every transition is a fade of at most this long (native press duration). */
export const REDUCED_MOTION_MS = 150

/** Shadows with no native tier (native's bar and detached come from inputs, at 2× radius as blur). */
export const WEB_SHADOWS = {
	pop: {
		light: "0 16px 40px rgb(0 0 0 / 0.12), 0 2px 6px rgb(0 0 0 / 0.04)",
		dark: "0 16px 40px rgb(0 0 0 / 0.45), 0 2px 6px rgb(0 0 0 / 0.2)",
	},
	"card-lift": {
		light: "0 10px 28px rgb(0 0 0 / 0.06), 0 1px 2px rgb(0 0 0 / 0.04)",
		dark: "0 10px 28px rgb(0 0 0 / 0.3), 0 1px 2px rgb(0 0 0 / 0.2)",
	},
} as const
