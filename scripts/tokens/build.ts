// Pure: native snapshot + web extras → tokens.css (Tailwind 4 @theme + theme blocks) and tokens.ts.
// Theme switching has one mechanism: CSS variables flip on [data-theme] or the system preference.
// Custom properties resolve var() where they are declared, so every token that references another
// is re-declared on each theme root, and a nested [data-theme] island recomputes it.
import { mix, parseHex, toHex } from "../../src/design-system/tokens/color.ts"
import {
	type ColorExpr,
	type NATIVE_ALPHA_COLORS,
	SWIFT_COLOR_NAMES,
	WEB_COLORS,
} from "../../src/design-system/tokens/web-extras.ts"
import {
	COMPACT_TYPE,
	CONTAINER_WIDTHS,
	DISTANCES,
	ICON_SIZES,
	LAYOUT,
	MICRO_TYPE,
	PROSE_LEADING,
	REDUCED_MOTION_MS,
	WEB_DURATIONS,
	WEB_EASINGS,
	WEB_SHADOWS,
} from "../../src/design-system/tokens/web-scale.ts"
import { linearEasing, settleTime } from "./lib/spring.ts"

type Theme = "light" | "dark"
interface Resolved {
	hex: string
	alpha: number
}
interface ColorToken {
	name: string
	css: Record<Theme, string>
	value: Record<Theme, Resolved>
}

export interface NativeTokens {
	$source: { commit: string }
	colors: Record<string, { light: string; dark: string }>
	swift: { assets: Record<string, string>; aliases: Record<string, string> }
	spacing: Record<string, number>
	radius: Record<string, number>
	barMetrics: Record<string, number>
	bottomChrome: Record<string, number>
	plusPanel: Record<string, number>
	shadow: Record<"bar" | "detached", { opacity: number; radius: number; y: number }>
	press: Record<string, number>
	activeTab: { inkWashLight: number; whiteWashDark: number }
	gradientInk: { photoScrim: number; sheenEdge: number }
	imageOutline: number
	type: Record<
		string,
		{ size: number; weight: number; tracking: number; lineHeight: number; mono: boolean }
	>
}
export interface NativeMotion {
	durations: Record<string, number>
	springs: Record<string, { response: number; dampingFraction: number }>
	snappyBounce: number
	curves: { easeOut: number[]; easeInOut: number[] }
}
export interface Inputs {
	tokens: NativeTokens
	motion: NativeMotion
	fonts: { interFallbackUnicodeRange: string }
}

const kebab = (s: string) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)
const n = (x: number, places = 4) => String(Math.round(x * 10 ** places) / 10 ** places)
const rgba = (r: number, g: number, b: number, a: number) => `rgb(${r} ${g} ${b} / ${n(a)})`
const solid = (hex: string): Resolved => ({ hex: hex.toUpperCase(), alpha: 1 })

export function buildColors(t: NativeTokens): ColorToken[] {
	const byName = new Map<string, ColorToken>()
	const add = (token: ColorToken) => byName.set(token.name, token)
	const get = (name: string) => {
		const token = byName.get(name)
		if (!token) throw new Error(`colour ${name} is referenced before it is defined`)
		return token
	}
	for (const [swift, asset] of Object.entries(t.swift.assets)) {
		const name = SWIFT_COLOR_NAMES[swift]
		const pair = t.colors[asset]
		if (!name || !pair) throw new Error(`Swift colour ${swift} (${asset}) has no CSS name`)
		add({ name, css: { ...pair }, value: { light: solid(pair.light), dark: solid(pair.dark) } })
	}
	for (const [swift, target] of Object.entries(t.swift.aliases)) {
		const name = SWIFT_COLOR_NAMES[swift]
		const to = SWIFT_COLOR_NAMES[target]
		if (!name || !to) throw new Error(`Swift alias ${swift} → ${target} has no CSS name`)
		const css = `var(--color-${to})`
		add({ name, css: { light: css, dark: css }, value: get(to).value })
	}
	const alpha = (light: [number, number], dark: [number, number]) => ({
		css: {
			light: rgba(light[0], light[0], light[0], light[1]),
			dark: rgba(dark[0], dark[0], dark[0], dark[1]),
		},
		value: {
			light: { hex: toHex([light[0], light[0], light[0]]), alpha: light[1] },
			dark: { hex: toHex([dark[0], dark[0], dark[0]]), alpha: dark[1] },
		},
	})
	const p = t.press
	const natives: Record<keyof typeof NATIVE_ALPHA_COLORS, ReturnType<typeof alpha>> = {
		"scrim-photo": alpha([0, t.gradientInk.photoScrim], [0, t.gradientInk.photoScrim]),
		sheen: alpha([255, t.gradientInk.sheenEdge], [255, t.gradientInk.sheenEdge]),
		"image-outline": alpha([0, t.imageOutline], [255, t.imageOutline]),
		"chrome-selected-wash": alpha([0, 0], [255, t.activeTab.whiteWashDark]),
		"chrome-press-wash": alpha([0, p.washLight ?? 0], [255, p.washDark ?? 0]),
	}
	for (const [name, token] of Object.entries(natives)) add({ name, ...token })
	// ActiveTabTuning light is an ink wash of label-primary, not black.
	const selected = get("chrome-selected-wash")
	selected.css.light = `color-mix(in srgb, var(--color-label-primary) ${n(t.activeTab.inkWashLight * 100)}%, transparent)`
	selected.value.light = {
		hex: get("label-primary").value.light.hex,
		alpha: t.activeTab.inkWashLight,
	}

	const evaluate = (expr: ColorExpr | "transparent", theme: Theme): [string, Resolved] => {
		if (expr === "transparent") return ["transparent", { hex: "#000000", alpha: 0 }]
		if ("ref" in expr) return [`var(--color-${expr.ref})`, get(expr.ref).value[theme]]
		if ("hex" in expr) return [expr.hex.toUpperCase(), solid(expr.hex)]
		if ("rgba" in expr) {
			const [r, g, b, a] = expr.rgba
			return [rgba(r, g, b, a), { hex: toHex([r, g, b]), alpha: a }]
		}
		const [a, pct, b] = expr.mix
		const [aCss, aVal] = evaluate(a, theme)
		const [bCss, bVal] = evaluate(b, theme)
		const css = `color-mix(in srgb, ${aCss} ${n(pct)}%, ${bCss})`
		if (b === "transparent") return [css, { hex: aVal.hex, alpha: aVal.alpha * (pct / 100) }]
		return [css, { hex: toHex(mix(parseHex(aVal.hex), parseHex(bVal.hex), pct / 100)), alpha: 1 }]
	}
	for (const [name, web] of Object.entries(WEB_COLORS)) {
		const [lightCss, light] = evaluate(web.light, "light")
		const [darkCss, dark] = evaluate(web.dark, "dark")
		add({ name, css: { light: lightCss, dark: darkCss }, value: { light, dark } })
	}
	return [...byName.values()]
}

const themeVarying = (c: ColorToken) => c.css.light !== c.css.dark
const referencesVars = (c: ColorToken) => c.css.light.includes("var(")

function typeQuartet(role: string, [size, line, weight, tracking]: readonly number[]) {
	return [
		`--text-${role}: calc(var(--type-unit) * ${n((size ?? 0) / 16)});`,
		`--text-${role}--line-height: calc(var(--type-unit) * ${n((line ?? 0) / 16)});`,
		`--text-${role}--letter-spacing: ${n(tracking ?? 0)}em;`,
		`--text-${role}--font-weight: ${weight};`,
	]
}

const floored = (role: string, [size]: readonly number[]) =>
	`--text-${role}: max(16px, calc(var(--type-unit) * ${n((size ?? 0) / 16)}));`

export function buildCss({ tokens: t, motion: m, fonts }: Inputs): string {
	const colors = buildColors(t)
	const L: string[] = []
	const indent = (lines: string[], depth: number) => lines.map((l) => `${"\t".repeat(depth)}${l}`)
	const sh = t.shadow
	const nativeShadow = (s: { opacity: number; radius: number; y: number }) =>
		`0 ${s.y}px ${s.radius * 2}px rgb(0 0 0 / ${s.opacity})`
	const comfortable = Object.fromEntries(
		Object.entries(t.type).map(([role, r]) => [
			role,
			[r.size, r.lineHeight, r.weight, r.tracking / r.size] as const,
		]),
	)
	const typeRoles: Array<[string, readonly number[]]> = [
		...Object.entries(comfortable).map(
			([role, q]) => [kebab(role), q] as [string, readonly number[]],
		),
		["display", comfortable.title ?? []],
		["reading", comfortable.body ?? []],
		["micro", MICRO_TYPE],
	]
	const snappy = Object.entries(m.durations).filter(
		([k]) => k !== "drawerChain" && k !== "highlightFade",
	)
	const z = 1 - m.snappyBounce
	const anySnappy = { response: 1, dampingFraction: z }
	const [progressName, progress] = Object.entries(m.springs)[0] ?? [
		"progress",
		{ response: 0.44, dampingFraction: 0.9 },
	]

	L.push(
		"/* GENERATED by scripts/tokens/tokens.generator.ts from inputs/native-tokens.json, inputs/native-motion.json,",
		`   inputs/native-fonts.json (buna-native ${t.$source.commit}) and src/design-system/tokens/web-*.ts. Do not edit. */`,
		"",
		...fontFaces(fonts.interFallbackUnicodeRange),
		"@theme static {",
		...indent(
			[
				"--color-*: initial; --font-*: initial; --text-*: initial; --radius-*: initial; --shadow-*: initial;",
				"--inset-shadow-*: initial; --drop-shadow-*: initial; --ease-*: initial; --animate-*: initial; --leading-*: initial;",
				'--font-sans: "Figtree", "Buna Inter Fallback", system-ui, sans-serif;',
				'--font-mono: ui-monospace, "SF Mono", Menlo, Consolas, monospace;',
				...typeRoles.flatMap(([role, q]) => typeQuartet(role, q)),
				`--leading-none: 1; --leading-tight: 1.2; --leading-prose: ${PROSE_LEADING};`,
				"--spacing: 4px;",
				...Object.entries(t.spacing).map(([k, v]) => `--spacing-${kebab(k)}: ${v}px;`),
				...["width", "min-width", "max-width", "flex-basis"].map((u) =>
					Object.entries(CONTAINER_WIDTHS)
						.map(([k, v]) => `--${u}-${k}: ${v}rem;`)
						.join(" "),
				),
				"--radius-xs: 4px;",
				...Object.entries(t.radius).map(([k, v]) => `--radius-${k}: ${v}px;`),
				`--radius-panel: ${t.plusPanel.panelRadius}px; --radius-capsule: 9999px; --radius-full: 9999px;`,
				`--radius-sm: ${t.radius.chip}px; --radius-md: ${t.radius.row}px; --radius-lg: ${t.radius.card}px; --radius-xl: ${t.plusPanel.panelRadius}px;`,
				...colors.map((c) => `--color-${c.name}: ${c.css.light};`),
				`--shadow-bar: ${nativeShadow(sh.bar)};`,
				`--shadow-detached: ${nativeShadow(sh.detached)};`,
				...Object.entries(WEB_SHADOWS).map(([k, v]) => `--shadow-${k}: ${v.light};`),
				"--shadow-top-light: 0 0 #0000;",
				"--shadow-hairline: inset 0 0 0 var(--hairline) var(--color-separator);",
				"--shadow-image-outline: inset 0 0 0 1px var(--color-image-outline);",
				`--ease-out: cubic-bezier(${m.curves.easeOut.join(", ")});`,
				`--ease-in-out: cubic-bezier(${m.curves.easeInOut.join(", ")});`,
				`--ease-snappy: ${linearEasing(anySnappy)};`,
				`--ease-${kebab(progressName)}: ${linearEasing(progress)};`,
				...Object.entries(WEB_EASINGS).map(([k, v]) => `--ease-${k}: ${v};`),
				"--animate-shimmer: shimmer var(--dur-shimmer) linear infinite;",
				"--animate-steam: steam var(--dur-steam) linear infinite;",
				// rem like Tailwind's own sm…2xl, so mixed breakpoints sort by width (700, 900, 1000, 1100 px).
				"--breakpoint-desktop: 43.75rem; --breakpoint-desktop-wide: 56.25rem; --breakpoint-split: 62.5rem; --breakpoint-ask-docked: 68.75rem;",
			],
			1,
		),
		"\t@keyframes shimmer {",
		"\t\tfrom { transform: translateX(-100%); }",
		"\t\tto { transform: translateX(100%); }",
		"\t}",
		"\t@keyframes steam {",
		"\t\t0% { opacity: 0; transform: translateY(8%); }",
		"\t\t40% { opacity: 1; }",
		"\t\t100% { opacity: 0; transform: translate(-4%, -12%) rotate(-4deg); }",
		"\t}",
		"}",
		"",
		"@layer theme {",
		"\t:root {",
		...indent(
			[
				"--type-unit: 1rem;",
				"--hairline: 0.5px;",
				...Object.entries(t.barMetrics).map(([k, v]) => `--bar-${kebab(k)}: ${v}px;`),
				...Object.entries(t.bottomChrome).map(([k, v]) => `--chrome-${kebab(k)}: ${v}px;`),
				...Object.entries(t.plusPanel).map(([k, v]) => `--plus-${kebab(k)}: ${v}px;`),
				...Object.entries(LAYOUT).map(
					([k, v]) => `--${k}: ${typeof v === "number" ? `${v}px` : v};`,
				),
				...Object.entries(ICON_SIZES).map(([k, v]) => `--icon-${k}: ${v}px;`),
				...Object.entries(m.durations).map(
					([k, v]) => `--dur-${kebab(k)}: ${Math.round(v * 1000)}ms;`,
				),
				...snappy.map(
					([k, v]) =>
						`--dur-snappy-${kebab(k)}: ${Math.round(settleTime({ response: v, dampingFraction: z }) * 1000)}ms;`,
				),
				`--dur-spring-${kebab(progressName)}: ${Math.round(settleTime(progress) * 1000)}ms;`,
				...Object.entries(WEB_DURATIONS).map(([k, v]) => `--dur-${k}: ${v}ms;`),
				`--press-scale: ${t.press.scale}; --press-opacity: ${t.press.opacity}; --press-scale-chrome: ${t.press.chromeScale}; --row-press-opacity: ${t.press.rowOpacity};`,
				...Object.entries(DISTANCES).map(([k, [v]]) => `--${k}: ${v};`),
				"--material-blur: blur(20px) saturate(1.5);",
			],
			2,
		),
		"\t}",
		"\t@media (resolution < 2dppx) {",
		"\t\t:root { --hairline: 1px; }",
		"\t}",
		"\t@supports (font: -apple-system-body) {",
		"\t\t@media (hover: none) and (pointer: coarse) {",
		"\t\t\t/* iOS Safari: 1rem follows Dynamic Type; re-base so the default size keeps the native scale. */",
		"\t\t\thtml { font: -apple-system-body; font-family: var(--font-sans); }",
		"\t\t\t:root { --type-unit: calc(1rem * 16 / 17); }",
		"\t\t}",
		"\t}",
		// Both densities explicit: a comfortable island (a phone-sized preview, a sheet) works inside compact.
		'\t[data-density="comfortable"] {',
		...indent(
			typeRoles.flatMap(([role, q]) => typeQuartet(role, q)),
			2,
		),
		"\t}",
		'\t[data-density="compact"] {',
		...indent(
			Object.entries(COMPACT_TYPE).flatMap(([role, q]) => typeQuartet(kebab(role), q)),
			2,
		),
		"\t}",
		// iOS zooms into a field whose text is under 16px, so on touch every role floors at 16px
		// inside form fields, in both densities.
		"\t@media (pointer: coarse) {",
		"\t\t:where(input, textarea, select),",
		'\t\t[data-density="comfortable"] :where(input, textarea, select) {',
		...indent(
			typeRoles.map(([role, q]) => floored(role, q)),
			3,
		),
		"\t\t}",
		'\t\t[data-density="compact"] :where(input, textarea, select) {',
		...indent(
			Object.entries(COMPACT_TYPE).map(([role, q]) => floored(kebab(role), q)),
			3,
		),
		"\t\t}",
		"\t}",
		"\t:root,",
		"\t[data-theme] {",
		...indent(
			[
				...colors
					.filter((c) => !themeVarying(c) && referencesVars(c))
					.map((c) => `--color-${c.name}: ${c.css.light};`),
				"--shadow-hairline: inset 0 0 0 var(--hairline) var(--color-separator);",
				"--shadow-image-outline: inset 0 0 0 1px var(--color-image-outline);",
				...pageFades(),
			],
			2,
		),
		"\t}",
		...themeBlock(
			"@media (prefers-color-scheme: dark)",
			':root:not([data-theme="light"])',
			"dark",
			colors,
		),
		...themeBlock(null, '[data-theme="dark"]', "dark", colors),
		...themeBlock(null, '[data-theme="light"]', "light", colors),
		"\t@media (prefers-reduced-motion: reduce) {",
		"\t\t:root {",
		...indent(
			[
				...Object.entries(m.durations)
					.filter(([, v]) => v * 1000 > REDUCED_MOTION_MS)
					.map(([k]) => `--dur-${kebab(k)}: ${REDUCED_MOTION_MS}ms;`),
				...snappy.map(([k]) => `--dur-snappy-${kebab(k)}: ${REDUCED_MOTION_MS}ms;`),
				`--dur-spring-${kebab(progressName)}: ${REDUCED_MOTION_MS}ms;`,
				...Object.entries(WEB_DURATIONS)
					.filter(
						([k, v]) =>
							v > REDUCED_MOTION_MS && !["highlight-hold", "shimmer", "steam"].includes(k),
					)
					.map(([k]) => `--dur-${k}: ${REDUCED_MOTION_MS}ms;`),
				"--press-scale: 1; --press-scale-chrome: 1;",
				"--animate-shimmer: none;",
				"--animate-steam: none;",
				...Object.entries(DISTANCES).map(([k, [, v]]) => `--${k}: ${v};`),
			],
			3,
		),
		"\t\t}",
		"\t}",
		"}",
		"",
	)
	return L.join("\n")
}

function themeBlock(
	media: string | null,
	selector: string,
	theme: Theme,
	colors: ColorToken[],
): string[] {
	const depth = media ? 2 : 1
	const pad = "\t".repeat(depth)
	const body = [
		`color-scheme: ${theme};`,
		...colors.filter(themeVarying).map((c) => `--color-${c.name}: ${c.css[theme]};`),
		...Object.entries(WEB_SHADOWS).map(([k, v]) => `--shadow-${k}: ${v[theme]};`),
		`--shadow-top-light: ${theme === "dark" ? "inset 0 1px 0 var(--color-sheen)" : "0 0 #0000"};`,
	]
	const inner = [`${pad}${selector} {`, ...body.map((l) => `${pad}\t${l}`), `${pad}}`]
	return media ? [`\t${media} {`, ...inner, "\t}"] : inner
}

/** Smoothstep page fades ending on the exact page colour (GradientInk.pageFade, 13 stops). */
function pageFades(): string[] {
	const stops = Array.from({ length: 13 }, (_, i) => {
		const t = i / 12
		const a = t * t * (3 - 2 * t)
		return `color-mix(in srgb, var(--color-background) ${n(a * 100, 1)}%, transparent) ${n(t * 100, 2)}%`
	})
	return [
		`--gradient-page-fade-down: linear-gradient(to bottom, ${stops.join(", ")});`,
		`--gradient-page-fade-up: linear-gradient(to top, ${stops.join(", ")});`,
	]
}

function fontFaces(unicodeRange: string): string[] {
	const face = (family: string, file: string, style: string, extra: string[] = []) => [
		"@font-face {",
		`\tfont-family: "${family}";`,
		`\tsrc: url("/fonts/${file}.woff2") format("woff2");`,
		"\tfont-weight: 300 900;",
		`\tfont-style: ${style};`,
		"\tfont-display: swap;",
		...extra.map((e) => `\t${e}`),
		"}",
	]
	return [
		...face("Figtree", "Figtree-Variable", "normal"),
		...face("Figtree", "Figtree-Italic-Variable", "italic"),
		...face("Buna Inter Fallback", "BunaInterFallback", "normal", [
			"size-adjust: 94%;",
			`unicode-range: ${unicodeRange};`,
		]),
		"",
	]
}
