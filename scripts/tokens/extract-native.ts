// Maintainer command: refresh the design-system inputs from the native app (plan 1.10, ADR 0008).
//
//   BUNA_NATIVE_DIR=~/Developer/buna-native bun run tokens:refresh
//
// Reads the colour assets, Theme.swift, Typography.swift, PlusMenu.swift, FloatingGlassBar+Tabs.swift,
// the icon manifest and the bundled fonts, and writes the committed snapshots in inputs/ (each with
// its source commit and file hashes). Generators read only those snapshots, so a clean clone of this
// repo never needs the native checkout. `readNative()` is also what the parity test compares with.
import { execFileSync } from "node:child_process"
import { createHash } from "node:crypto"
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { homedir } from "node:os"
import { join } from "node:path"
import { repoRoot } from "../lib/repo.ts"
import {
	colorAliases,
	ExtractError,
	enumBody,
	numericLets,
	one,
	resolvedLets,
	springLets,
	switchArms,
} from "./lib/swift-parse.ts"

export const nativeDir = () =>
	process.env.BUNA_NATIVE_DIR ?? join(homedir(), "Developer", "buna-native")

const FILES = {
	theme: "BunaNative/Theme/Theme.swift",
	typography: "BunaNative/Theme/Typography.swift",
	plusMenu: "BunaNative/Components/PlusMenu.swift",
	tabs: "BunaNative/Components/FloatingGlassBar+Tabs.swift",
	manifest: "tools/icons/manifest.json",
	designTokens: "docs/design-system/design-tokens.json",
} as const

const sha256 = (text: string | Buffer) => createHash("sha256").update(text).digest("hex")

function source(dir: string, files: string[]) {
	let commit = "unknown"
	try {
		commit = execFileSync("git", ["-C", dir, "rev-parse", "--short=8", "HEAD"], {
			encoding: "utf8",
		}).trim()
	} catch {}
	const hashes: Record<string, string> = {}
	for (const f of files) hashes[f] = sha256(readFileSync(join(dir, f)))
	return { repo: "buna-native", commit, files: hashes }
}

/** 0xFA, 250, or 0.98 → 0..255 */
function component(value: string): number {
	if (value.startsWith("0x")) return Number.parseInt(value.slice(2), 16)
	const n = Number(value)
	return n <= 1 && value.includes(".") ? Math.round(n * 255) : n
}

const hex = (r: number, g: number, b: number) =>
	`#${[r, g, b].map((c) => c.toString(16).padStart(2, "0").toUpperCase()).join("")}`

interface ColorsetEntry {
	appearances?: { appearance: string; value: string }[]
	color?: { "color-space": string; components: Record<string, string> }
}

/** Colours the web answers in its own way (web-extras.ts says why), so native's are left out. */
const WEB_ANSWERS = new Set(["PictureDim"])

export function readColorsets(dir: string) {
	const root = join(dir, "BunaNative/Assets.xcassets")
	const colors: Record<string, { light: string; dark: string }> = {}
	for (const name of readdirSync(root).sort()) {
		if (!name.endsWith(".colorset") || name === "AccentColor.colorset") continue
		if (WEB_ANSWERS.has(name.replace(".colorset", ""))) continue
		const json = JSON.parse(readFileSync(join(root, name, "Contents.json"), "utf8")) as {
			colors: ColorsetEntry[]
		}
		const pair: Record<string, string> = {}
		for (const entry of json.colors) {
			if (!entry.color) continue
			const look = entry.appearances?.find((a) => a.appearance === "luminosity")?.value ?? "light"
			if (entry.appearances?.some((a) => a.appearance === "contrast"))
				throw new ExtractError(`${name}: high-contrast variants need a prefers-contrast block`)
			if (entry.color["color-space"] !== "srgb")
				throw new ExtractError(`${name}: colour space ${entry.color["color-space"]} is not sRGB`)
			const c = entry.color.components
			if (Number(c.alpha) !== 1) throw new ExtractError(`${name}: alpha ${c.alpha} is not 1`)
			pair[look] = hex(component(c.red ?? ""), component(c.green ?? ""), component(c.blue ?? ""))
		}
		if (!pair.light || !pair.dark) throw new ExtractError(`${name}: needs a light and a dark value`)
		colors[name.replace(".colorset", "")] = { light: pair.light, dark: pair.dark }
	}
	if (Object.keys(colors).length !== 30)
		throw new ExtractError(`expected 30 colorsets, found ${Object.keys(colors).length}`)
	return colors
}

function readTypography(
	text: string,
	exported: { typography: Record<string, { $value?: { lineHeight?: string } }> },
) {
	const body = enumBody(text, "AppFont")
	const roles = [...body.matchAll(/^\s+case (\w+)\s+\/\//gm)].map((m) => m[1] as string)
	if (roles.length !== 10)
		throw new ExtractError(`AppFont: expected 10 roles, found ${roles.length}`)
	const size = switchArms(body, "size")
	const weight = switchArms(body, "weight")
	const style = switchArms(body, "textStyle")
	const tracking = switchArms(body, "tracking")
	const lineSpacing = one(
		body,
		/var lineSpacing: CGFloat \{ self == \.body \? ([\d.]+) : 0 \}/,
		"AppFont.lineSpacing",
	)
	const weights: Record<string, number> = { regular: 400, medium: 500, semibold: 600, bold: 700 }
	const pick = (arms: Record<string, string>, role: string) => {
		const v = arms[role] ?? arms.default
		if (v === undefined) throw new ExtractError(`AppFont.${role} has no value`)
		return v
	}
	return Object.fromEntries(
		roles.map((role) => [
			role,
			{
				size: Number(pick(size, role)),
				weight: weights[pick(weight, role).slice(1)] ?? Number.NaN,
				textStyle: pick(style, role).slice(1),
				tracking: Number(pick(tracking, role)),
				lineSpacing: role === "body" ? lineSpacing : 0,
				mono: role === "diff",
				// Line heights live only in the exported design-tokens.json (the SF text-style rhythm).
				lineHeight: Number.parseFloat(exported.typography[role]?.$value?.lineHeight ?? "NaN"),
			},
		]),
	)
}

/** The named constants, in this order, or throws when native dropped or renamed one. */
function pick(all: Record<string, number>, names: string[], where: string): Record<string, number> {
	const out: Record<string, number> = {}
	for (const n of names) {
		if (all[n] === undefined) throw new ExtractError(`${where}.${n} not found`)
		out[n] = all[n]
	}
	return out
}

export function readNative(dir = nativeDir()) {
	if (!existsSync(join(dir, FILES.theme))) throw new ExtractError(`no native checkout at ${dir}`)
	const read = (f: string) => readFileSync(join(dir, f), "utf8")
	const theme = read(FILES.theme)
	const colors = readColorsets(dir)
	const { assets, aliases } = colorAliases(theme)
	for (const [name, asset] of Object.entries(assets))
		if (WEB_ANSWERS.has(asset)) delete assets[name]
		else if (!colors[asset])
			throw new ExtractError(`Theme.swift names Color("${asset}") with no colorset`)

	const spacing = numericLets(enumBody(theme, "Spacing"), "CGFloat", 7, "Spacing")
	const radius = pick(
		resolvedLets(enumBody(theme, "Radius"), "CGFloat", { Spacing: spacing }, "Radius"),
		["chip", "row", "card"],
		"Radius",
	)
	const bars = numericLets(enumBody(theme, "BarMetrics"), "CGFloat", 3, "BarMetrics")
	const motionBody = enumBody(theme, "Motion")
	const durations = numericLets(motionBody, "TimeInterval", 10, "Motion")
	const springs = springLets(motionBody, 1, "Motion")
	const scope = { Spacing: spacing, Radius: radius, BarMetrics: bars }
	const plus = read(FILES.plusMenu)
	const plusBody = enumBody(plus, "PlusPanelMetrics")
	const tabs = read(FILES.tabs)

	const tokens = {
		$source: source(
			dir,
			Object.values(FILES).filter((f) => f !== FILES.manifest),
		),
		colors,
		swift: { assets, aliases },
		spacing,
		radius,
		barMetrics: bars,
		// Read as native writes them (`gap = Spacing.xl`, `panelRadius = Radius.card + tileGap`), so a
		// native change to a relationship moves the token instead of passing silently.
		bottomChrome: pick(
			resolvedLets(enumBody(theme, "BottomChromeMetrics"), "CGFloat", scope, "BottomChromeMetrics"),
			["height", "orbDiameter", "gap", "stackGap", "edgeInset", "bottomInset"],
			"BottomChromeMetrics",
		),
		plusPanel: pick(
			resolvedLets(plusBody, "CGFloat", scope, "PlusPanelMetrics"),
			["tileGap", "tileHeight", "tileRadius", "panelRadius", "glyphSize"],
			"PlusPanelMetrics",
		),
		shadow: {
			bar: {
				opacity: one(
					theme,
					/opacity\(detached \? [\d.]+ : ([\d.]+)\)/,
					"floatingShadow bar opacity",
				),
				radius: one(theme, /radius: detached \? \d+ : (\d+)/, "floatingShadow bar radius"),
				y: one(theme, /y: detached \? \d+ : (\d+)\)/, "floatingShadow bar y"),
			},
			detached: {
				opacity: one(theme, /opacity\(detached \? ([\d.]+) :/, "floatingShadow detached opacity"),
				radius: one(theme, /radius: detached \? (\d+) :/, "floatingShadow detached radius"),
				y: one(theme, /y: detached \? (\d+) :/, "floatingShadow detached y"),
			},
		},
		press: {
			scale: one(
				enumOrStruct(theme, "PressableScale"),
				/isPressed \? ([\d.]+) : 1\)\)/,
				"PressableScale scale",
			),
			opacity: one(
				enumOrStruct(theme, "PressableScale"),
				/\.opacity\(configuration\.isPressed \? ([\d.]+)/,
				"PressableScale opacity",
			),
			chromeScale: one(theme, /\(pressed \? ([\d.]+) : 1\)/, "PressHighlight scale"),
			washLight: one(
				theme,
				/return colorScheme == \.dark \? [\d.]+ : ([\d.]+)\n/,
				"PressHighlight light wash",
			),
			washDark: one(
				theme,
				/return colorScheme == \.dark \? ([\d.]+) : [\d.]+\n/,
				"PressHighlight dark wash",
			),
			washOnPhotoLight: one(
				theme,
				/if tint != nil \{ return colorScheme == \.dark \? [\d.]+ : ([\d.]+) \}/,
				"PressHighlight photo wash light",
			),
			washOnPhotoDark: one(
				theme,
				/if tint != nil \{ return colorScheme == \.dark \? ([\d.]+) :/,
				"PressHighlight photo wash dark",
			),
			rowOpacity: one(
				enumOrStruct(theme, "RowHighlight"),
				/isPressed \? ([\d.]+) : 1/,
				"RowHighlight opacity",
			),
		},
		activeTab: {
			inkWashLight: one(
				tabs,
				/static var inkWashLight: Double = ([\d.]+)/,
				"ActiveTabTuning light",
			),
			whiteWashDark: one(
				tabs,
				/static var whiteWashDark: Double = ([\d.]+)/,
				"ActiveTabTuning dark",
			),
		},
		gradientInk: {
			photoScrim: one(
				theme,
				/photoScrim = Color\.black\.opacity\(([\d.]+)\)/,
				"GradientInk.photoScrim",
			),
			sheenEdge: one(
				theme,
				/sheenEdge = Color\.white\.opacity\(([\d.]+)\)/,
				"GradientInk.sheenEdge",
			),
		},
		imageOutline: one(theme, /Color\.primary\.opacity\(([\d.]+)\), lineWidth: 1\)/, "imageOutline"),
		tintedRankWash: one(theme, /static let tintedRankWash: Double = ([\d.]+)/, "tintedRankWash"),
		type: readTypography(read(FILES.typography), JSON.parse(read(FILES.designTokens))),
	}

	const motion = {
		$source: source(dir, [FILES.theme]),
		durations,
		springs,
		// SwiftUI constants (not in Theme.swift): `.snappy(duration: d)` is a spring with response d
		// and bounce 0.15; `.easeOut` / `.easeInOut` are CoreAnimation's standard curves.
		snappyBounce: 0.15,
		curves: { easeOut: [0, 0, 0.58, 1], easeInOut: [0.42, 0, 0.58, 1] },
	}

	const manifest = JSON.parse(read(FILES.manifest)) as {
		phosphor: string
		icons: Record<string, { phosphor: string; active: boolean; label: string; scale?: number }>
	}
	const icons = {
		$source: source(dir, [FILES.manifest]),
		phosphor: manifest.phosphor,
		icons: Object.fromEntries(
			Object.entries(manifest.icons).map(([name, i]) => [
				name,
				{
					phosphor: i.phosphor,
					active: i.active,
					label: i.label,
					...(i.scale ? { scale: i.scale } : {}),
				},
			]),
		),
	}
	crossCheck(colors, JSON.parse(read(FILES.designTokens)))
	return { tokens, motion, icons }
}

function enumOrStruct(source: string, name: string): string {
	const start = source.indexOf(`struct ${name}`)
	if (start < 0) throw new ExtractError(`struct ${name} not found`)
	return source.slice(start, source.indexOf("\n}\n", start))
}

/** The exported design-tokens.json must agree with the colorsets (it catches a stale export too). */
function crossCheck(
	colors: Record<string, { light: string; dark: string }>,
	exported: {
		color: { light: Record<string, { $value: string }>; dark: Record<string, { $value: string }> }
	},
) {
	const flat = (s: string) => s.replace(/[^a-z0-9]/gi, "").toLowerCase()
	const byName = new Map(Object.entries(colors).map(([k, v]) => [flat(k), v]))
	let compared = 0
	for (const look of ["light", "dark"] as const) {
		for (const [key, token] of Object.entries(exported.color[look] ?? {})) {
			const native = byName.get(flat(key))
			if (!native || typeof token?.$value !== "string" || !token.$value.startsWith("#")) continue
			compared++
			if (native[look].toUpperCase() !== token.$value.toUpperCase())
				throw new ExtractError(
					`design-tokens.json ${look}.${key} = ${token.$value}, colorset says ${native[look]}`,
				)
		}
	}
	if (compared < 30) throw new ExtractError(`cross-check compared only ${compared} colours`)
}

const stable = (value: unknown) => `${JSON.stringify(value, null, "\t")}\n`

function writeFonts(dir: string, root: string) {
	const fontsOut = join(root, "public/fonts")
	mkdirSync(fontsOut, { recursive: true })
	const fonts = ["Figtree-Variable", "Figtree-Italic-Variable", "BunaInterFallback"]
	for (const f of fonts)
		execFileSync(
			"uvx",
			[
				"--from",
				"fonttools[woff]",
				"fonttools",
				"ttLib.woff2",
				"compress",
				"-o",
				join(fontsOut, `${f}.woff2`),
				join(dir, "BunaNative/Fonts", `${f}.ttf`),
			],
			{ stdio: "inherit" },
		)
	for (const l of ["Figtree-OFL.txt", "Inter-OFL.txt"])
		cpSync(join(dir, "BunaNative/Fonts", l), join(fontsOut, l))
	const ranges = execFileSync(
		"uvx",
		[
			"--from",
			"fonttools",
			"python",
			"-c",
			UNICODE_RANGE_PY,
			join(dir, "BunaNative/Fonts/BunaInterFallback.ttf"),
		],
		{ encoding: "utf8" },
	).trim()
	return {
		$source: source(
			dir,
			fonts.map((f) => `BunaNative/Fonts/${f}.ttf`),
		),
		interFallbackUnicodeRange: ranges,
	}
}

const UNICODE_RANGE_PY = `
import sys
from fontTools.ttLib import TTFont
cps = sorted(TTFont(sys.argv[1]).getBestCmap().keys())
out, start, prev = [], None, None
for c in cps:
    if start is None: start = prev = c; continue
    if c == prev + 1: prev = c; continue
    out.append((start, prev)); start = prev = c
out.append((start, prev))
print(", ".join(("U+%X" % a) if a == b else ("U+%X-%X" % (a, b)) for a, b in out))
`

if (import.meta.main) {
	const dir = nativeDir()
	const { tokens, motion, icons } = readNative(dir)
	writeFileSync(join(repoRoot, "inputs/native-tokens.json"), stable(tokens))
	writeFileSync(join(repoRoot, "inputs/native-motion.json"), stable(motion))
	writeFileSync(join(repoRoot, "inputs/icon-manifest.json"), stable(icons))
	const custom = join(repoRoot, "inputs/icons/custom/regular")
	mkdirSync(custom, { recursive: true })
	for (const f of readdirSync(join(dir, "tools/icons/custom/regular")))
		cpSync(join(dir, "tools/icons/custom/regular", f), join(custom, f))
	if (process.argv.includes("--fonts"))
		writeFileSync(join(repoRoot, "inputs/native-fonts.json"), stable(writeFonts(dir, repoRoot)))
	console.log(`tokens:refresh: inputs/ refreshed from ${dir} (${tokens.$source.commit})`)
}
