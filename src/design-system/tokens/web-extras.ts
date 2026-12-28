// Web-only design tokens: what the browser needs and native has no answer for (hover, focus, a
// desktop shell, popovers, density, a second contrast-safe ink). Every entry derives from native
// tokens or names its source, and carries the reason it exists (ADR 0008, scout tokens.md A.2).
// scripts/tokens/tokens.generator.ts reads this file with inputs/native-*.json and writes
// tokens.gen.css and tokens.gen.ts. Edit here, then `bun run gen`.

/** A colour expression. `ref` names another colour token (its CSS name without `--color-`). */
export type ColorExpr =
	| { ref: string }
	| { hex: string }
	| { rgba: readonly [number, number, number, number] }
	| { mix: readonly [ColorExpr, number, ColorExpr | "transparent"] }

export interface WebColor {
	light: ColorExpr
	dark: ColorExpr
	reason: string
}

const ref = (name: string): ColorExpr => ({ ref: name })
const mixT = (name: string, pct: number): ColorExpr => ({ mix: [ref(name), pct, "transparent"] })
const both = (expr: ColorExpr, reason: string): WebColor => ({ light: expr, dark: expr, reason })

/** Swift colour names → CSS names (docs/design-system/web-color-equivalents.md, 1:1). Every name
 * in Theme.swift must appear here, so a new native colour fails the build until it is mapped. */
export const SWIFT_COLOR_NAMES: Record<string, string> = {
	appBackground: "background",
	appSurface: "surface",
	appCard: "card",
	appMuted: "muted",
	appBorder: "separator",
	appText: "label-primary",
	appTextSecondary: "label-secondary",
	appPlaceholder: "placeholder",
	appActionAffirmative: "action-affirmative",
	appActionOrdinary: "action-ordinary",
	appActionQuiet: "action-quiet",
	appSelectionSolid: "selection-solid",
	appSelectionOnSolid: "selection-on-solid",
	appSelectionMark: "selection-mark",
	appSelectionGround: "selection-ground",
	appStatusSuccess: "status-success",
	appSuccessSurface: "success-surface",
	appSuccessInk: "success-ink",
	appStatusAttention: "status-attention",
	appAttentionSurface: "attention-surface",
	appAttentionInk: "attention-ink",
	appStatusWarning: "status-warning",
	appWarningInk: "warning-ink",
	appStatusError: "status-error",
	appInkOnSolid: "ink-on-solid",
	appInkOnBright: "ink-on-bright",
	appVoiceActivityGreen: "voice-activity-1",
	appVoiceMaterial2: "voice-activity-2",
	appVoiceMaterial3: "voice-activity-3",
	appVoiceMaterial4: "voice-activity-4",
	appVoiceMaterialMint: "voice-material-mint",
	appBrand: "brand",
	appTipSurface: "tip-surface",
	appMacroProtein: "macro-protein",
	appMacroCarbs: "macro-carbs",
	appMacroFat: "macro-fat",
	appLogoGround: "logo-ground",
	appLogoInk: "logo-ink",
}

export const WEB_COLORS: Record<string, WebColor> = {
	"table-cloth": both(
		{ hex: "#183D25" },
		"The linen on the sign-in page, before its picture is there.",
	),
	"table-stitch": both({ hex: "#C8F2C9" }, "The seam of that cloth, drawn thin."),
	"guest-eye": both({ hex: "#1A1714" }, "Eyes the page draws on the painted guests."),
	"guest-eye-pale": both({ hex: "#FFFDF8" }, "The same on a dark face."),
	"sign-in-ground": both(
		{ hex: "#FFFFFF" },
		"Apple's button is black or white, never black on dark; white works on both, and Google's matches it.",
	),
	"sign-in-ink": both({ hex: "#000000" }, "Apple's logo and title on white are black."),
	"sign-in-google-blue": both({ hex: "#4285F4" }, "Google's standard multicolour G brand asset."),
	"sign-in-google-green": both({ hex: "#34A853" }, "Google's standard multicolour G brand asset."),
	"sign-in-google-yellow": both({ hex: "#FBBC05" }, "Google's standard multicolour G brand asset."),
	"sign-in-google-red": both({ hex: "#EA4335" }, "Google's standard multicolour G brand asset."),
	"agent-claude": both(
		{ hex: "#D97757" },
		"Claude's own colour, for its mark when it asks to connect.",
	),
	"bg-shell": {
		light: ref("surface"),
		dark: { mix: [ref("background"), 70, { hex: "#000000" }] },
		reason:
			"Desktop frame behind the inset main panel (Linear shell). Native has no desktop shell.",
	},
	"bg-panel": both(
		ref("background"),
		"The inset main panel; a role so the shell can change later.",
	),
	"bg-band": {
		light: { mix: [ref("surface"), 80, ref("background")] },
		dark: { mix: [ref("surface"), 70, ref("background")] },
		reason: "Sticky group header band in desktop lists, inset like a row's wash.",
	},
	"selection-thumb": {
		light: ref("card"),
		dark: { mix: [{ hex: "#FFFFFF" }, 14, ref("muted")] },
		reason:
			"The selected segment in a muted track. Dark card is darker than muted, so dark is muted plus the selection wash (white 14%), as the onboarding prototype's thumb.",
	},
	"fill-hover": {
		light: mixT("label-primary", 4),
		dark: mixT("label-primary", 4.5),
		reason: "Pointer hover, quieter than press and selection. Gated to (hover: hover).",
	},
	"fill-press": {
		light: mixT("label-primary", 7),
		dark: mixT("label-primary", 9),
		reason: "In-content press wash on small desktop icon buttons. Chrome uses chrome-press-wash.",
	},
	"scroll-thumb": {
		light: mixT("label-primary", 28),
		dark: mixT("label-primary", 32),
		reason: "The desktop's scroll thumb. Native's is the system's own.",
	},
	"scroll-thumb-active": {
		light: mixT("label-primary", 50),
		dark: mixT("label-primary", 55),
		reason: "The scroll thumb under the mouse and while it is dragged.",
	},
	divider: both(mixT("separator", 70), "List dividers (DESIGN.md: hairlines drawn at 60 to 70%)."),
	"focus-ring": both(
		ref("label-secondary"),
		"Keyboard focus (native has none). 4.92 to 7.31:1 on every ground; a 45% ink ring fails 3:1.",
	),
	"overlay-scrim": {
		light: { rgba: [0, 0, 0, 0.22] },
		dark: { rgba: [0, 0, 0, 0.45] },
		reason: "Modal and sheet dim (light = native photo scrim strength).",
	},
	"picture-dim": {
		light: { rgba: [255, 255, 255, 0] },
		dark: { hex: "#D6CABA" },
		reason:
			"Multiplied over pale pictures only (plates, ingredients, tags), whose white tiles are otherwise the brightest thing on a dark page (native has the same glare). White becomes warm paper; the food's own colours keep their strength, which a dark veil would grey.",
	},
	"error-surface": both(
		mixT("status-error", 12),
		"Allergy chip and error passage ground: native appStatusError.opacity(0.12).",
	),
	"error-ink": {
		light: { mix: [ref("status-error"), 85, ref("label-primary")] },
		dark: { mix: [ref("status-error"), 65, ref("label-primary")] },
		reason:
			"Error TEXT that passes AA on every ground (native status-error is 4.01:1 on dark card, 3.47 in the allergy chip). Composed from existing tokens; status-error stays for glyphs and fills.",
	},
	"affirmative-ink": {
		light: { mix: [ref("action-affirmative"), 90, ref("label-primary")] },
		dark: { mix: [ref("action-affirmative"), 63, ref("label-primary")] },
		reason:
			"Green WORDS on a neutral ground, and the check on a chosen row, passing AA everywhere (native writes them in the fill green: 3.17:1 on dark card). success-ink is for finished things on their own pale green.",
	},
	"sentiment-positive-fill": both(
		mixT("action-affirmative", 14),
		"Sentiment exception (thumbs up).",
	),
	"sentiment-negative-fill": both(mixT("status-error", 14), "Sentiment exception (thumbs down)."),
	"action-affirmative-hover": both(
		{ mix: [ref("action-affirmative"), 87.5, { hex: "#000000" }] },
		"Hover on the solid green button: the same green, 12.5% darker.",
	),
	"attention-solid": both(
		{ hex: "#2F6FED" },
		"Count badge fill with white numerals, constant across themes: white on native dark attention is 3.88:1.",
	),
	"chrome-press-wash-photo": {
		light: { rgba: [255, 255, 255, 0.2] },
		dark: { rgba: [255, 255, 255, 0.22] },
		reason: "Press wash on controls over a photo (native PressHighlight with a white tint).",
	},
	"rank-wash": both(
		mixT("label-primary", 10),
		"Native GlassChromeFill.tintedRankWash over a tinted solid face.",
	),
	"monogram-wash": both(
		{ mix: [ref("brand"), 16, ref("card")] },
		"Avatar monogram disc (native SettingsAtoms: brand 16% over card).",
	),
	"monogram-ink": both(
		mixT("label-primary", 68),
		"Avatar monogram letters (native: label-primary 68%).",
	),
	"tooltip-bg": {
		light: ref("label-primary"),
		dark: ref("muted"),
		reason: "Tooltip ground (desktop only; native has none).",
	},
	"tooltip-fg": {
		light: ref("background"),
		dark: ref("label-primary"),
		reason: "Tooltip text.",
	},
	"material-chrome": {
		light: mixT("card", 78),
		dark: mixT("card", 80),
		reason: "Glass chrome tint under a backdrop blur; solid card under reduced transparency.",
	},
	"material-sheet": both(
		mixT("background", 94),
		"Native warmSheetBackground: cream 94% over material.",
	),
	// A colour for every day (ADR 2026-12-27-one-system): the day stickers, the same by day and by night.
	"day-sun": both({ hex: "#173A24" }, "Sunday's sticker: Buna's deep green."),
	"day-mon": both({ hex: "#FFD976" }, "Monday's sticker: butter."),
	"day-tue": both({ hex: "#FFB7CF" }, "Tuesday's sticker: pink."),
	"day-wed": both({ hex: "#BFDDF7" }, "Wednesday's sticker: pale blue."),
	"day-thu": both({ hex: "#C8F2C9" }, "Thursday's sticker: Buna's mint."),
	"day-fri": both({ hex: "#3FBD4B" }, "Friday's sticker: leaf green."),
	"day-sat": both({ hex: "#FFA566" }, "Saturday's sticker: apricot."),
	"day-ink": both({ hex: "#173A24" }, "What is written on a day's sticker."),
	"day-ink-on-deep": both({ hex: "#C8F2C9" }, "What is written on Sunday's sticker."),
	"sticker-edge": both({ hex: "#FFFFFF" }, "The white edge a sticker is cut out with."),
}

/** Native constants carried as colours (values come from inputs/native-tokens.json). */
export const NATIVE_ALPHA_COLORS = {
	"scrim-photo": "GradientInk.photoScrim: black, never tinted",
	sheen: "GradientInk.sheenEdge: white, dark-card top light",
	"image-outline": "imageOutline: Color.primary 8% (black in light, white in dark)",
	"chrome-selected-wash": "ActiveTabTuning: ink 8% light, white 14% dark",
	"chrome-press-wash": "PressHighlight: Color.primary 7% light, 12% dark",
} as const
