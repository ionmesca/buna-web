// Every text/ground and glyph/ground pair the design system renders, with its WCAG requirement
// (plan 1.10, scout tokens.md C). `must-pass` pairs are asserted at their threshold in both themes.
// `known-fail` pairs are native pairs that miss AA: the web never renders them, uses the composed
// replacement named in `use`, and the test pins the measured ratio so a change is conscious.

export type PairKind = "text" | "graphic"

export interface ContrastPair {
	fg: string
	bg: string
	/** Opaque ground under a translucent `bg` (default: card). */
	over?: string
	kind: PairKind
	where: string
}

export interface KnownFail extends ContrastPair {
	theme: "light" | "dark"
	ratio: number
	use: string
}

export const THRESHOLD: Record<PairKind, number> = { text: 4.5, graphic: 3 }

const grounds = ["background", "card", "surface", "muted"] as const
const onGrounds = (fg: string, kind: PairKind, where: string): ContrastPair[] =>
	grounds.map((bg) => ({ fg, bg, kind, where }))

export const MUST_PASS: ContrastPair[] = [
	...onGrounds("label-primary", "text", "primary text"),
	...onGrounds("label-secondary", "text", "secondary text"),
	...onGrounds("error-ink", "text", "error and destructive text"),
	...onGrounds("affirmative-ink", "text", "green words, the check on a chosen row"),
	...onGrounds("focus-ring", "graphic", "keyboard focus ring"),
	{ fg: "placeholder", bg: "card", kind: "text", where: "field placeholder (fields sit on card)" },
	{ fg: "placeholder", bg: "background", kind: "text", where: "field placeholder on the page" },
	{ fg: "ink-on-solid", bg: "action-affirmative", kind: "text", where: "affirmative button" },
	{ fg: "ink-on-solid", bg: "action-affirmative-hover", kind: "text", where: "affirmative hover" },
	{ fg: "ink-on-solid", bg: "attention-solid", kind: "text", where: "count badge numerals" },
	{ fg: "ink-on-bright", bg: "status-warning", kind: "text", where: "blocked surface label" },
	{ fg: "success-ink", bg: "success-surface", kind: "text", where: "finished things" },
	{ fg: "attention-ink", bg: "attention-surface", kind: "text", where: "attention passage" },
	{ fg: "warning-ink", bg: "background", kind: "text", where: "advisory line" },
	{ fg: "warning-ink", bg: "card", kind: "text", where: "advisory line on a card" },
	{ fg: "label-primary", bg: "error-surface", kind: "text", where: "allergy chip text" },
	{ fg: "error-ink", bg: "error-surface", kind: "text", where: "error passage text" },
	{ fg: "label-primary", bg: "tip-surface", kind: "text", where: "a cook's tip" },
	{ fg: "warning-ink", bg: "tip-surface", kind: "graphic", where: "the bulb on a tip" },
	{ fg: "monogram-ink", bg: "monogram-wash", kind: "text", where: "avatar monogram" },
	{ fg: "tooltip-fg", bg: "tooltip-bg", kind: "text", where: "tooltip" },
	{ fg: "label-primary", bg: "chrome-selected-wash", kind: "text", where: "selected tab pill" },
	{
		fg: "label-primary",
		bg: "selection-thumb",
		kind: "text",
		where: "selected seat in a muted track",
	},
	{ fg: "label-primary", bg: "bg-shell", kind: "text", where: "desktop sidebar" },
	{ fg: "label-secondary", bg: "bg-shell", kind: "text", where: "desktop sidebar meta" },
	{ fg: "label-primary", bg: "bg-band", kind: "text", where: "desktop band header" },
	{ fg: "label-secondary", bg: "bg-band", kind: "text", where: "desktop band meta" },
	{ fg: "label-primary", bg: "fill-hover", over: "background", kind: "text", where: "hovered row" },
	{ fg: "label-primary", bg: "fill-press", over: "background", kind: "text", where: "pressed row" },
	{
		fg: "label-primary",
		bg: "material-chrome",
		over: "background",
		kind: "text",
		where: "glass chrome",
	},
	{ fg: "focus-ring", bg: "bg-shell", kind: "graphic", where: "focus ring in the sidebar" },
	{ fg: "placeholder", bg: "card", kind: "graphic", where: "switch off-track ring on a card" },
	{
		fg: "placeholder",
		bg: "background",
		kind: "graphic",
		where: "switch off-track ring on the page",
	},
	{ fg: "action-affirmative", bg: "background", kind: "graphic", where: "green glyph" },
	{ fg: "action-affirmative", bg: "card", kind: "graphic", where: "green glyph on a card" },
	{ fg: "status-attention", bg: "background", kind: "graphic", where: "attention glyph" },
	{ fg: "status-attention", bg: "card", kind: "graphic", where: "attention glyph on a card" },
	{ fg: "status-error", bg: "background", kind: "graphic", where: "destructive glyph" },
	{ fg: "status-error", bg: "card", kind: "graphic", where: "destructive glyph on a card" },
	{ fg: "ink-on-solid", bg: "status-error", kind: "graphic", where: "Remove behind a swiped row" },
	{
		fg: "ink-on-solid",
		bg: "action-affirmative",
		kind: "graphic",
		where: "B mark on the brand chip",
	},
]

export const KNOWN_FAILS: KnownFail[] = [
	{
		fg: "ink-on-solid",
		bg: "status-attention",
		theme: "dark",
		ratio: 3.88,
		kind: "text",
		where: "native count badge",
		use: "attention-solid",
	},
	{
		fg: "status-error",
		bg: "card",
		theme: "dark",
		ratio: 4.01,
		kind: "text",
		where: "native destructive text on a card",
		use: "error-ink",
	},
	{
		fg: "status-error",
		bg: "error-surface",
		theme: "light",
		ratio: 4.41,
		kind: "text",
		where: "native allergy chip",
		use: "label-primary on error-surface",
	},
	{
		fg: "status-error",
		bg: "error-surface",
		theme: "dark",
		ratio: 3.46,
		kind: "text",
		where: "native allergy chip",
		use: "label-primary on error-surface",
	},
	{
		fg: "action-affirmative",
		bg: "background",
		theme: "dark",
		ratio: 3.89,
		kind: "text",
		where: "green as a text colour",
		use: "affirmative-ink, or a filled affirmative control (register 1)",
	},
	{
		fg: "action-affirmative",
		bg: "card",
		theme: "dark",
		ratio: 3.15,
		kind: "text",
		where: "green as a text colour",
		use: "affirmative-ink, or a filled affirmative control (register 1)",
	},
	{
		fg: "placeholder",
		bg: "surface",
		theme: "light",
		ratio: 4.29,
		kind: "text",
		where: "a field on the surface plate",
		use: "fields sit on card or background",
	},
	{
		fg: "selection-mark",
		bg: "muted",
		theme: "dark",
		ratio: 2.62,
		kind: "graphic",
		where: "green check on a muted fill",
		use: "affirmative-ink",
	},
]
