// The design tokens cannot drift from native without a red test (plan 1.10, owner ruling 8).
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { spring as motionSpring } from "motion"
import { describe, expect, it } from "vitest"
import { contrast, mix, parseHex, type RGB } from "../../src/design-system/tokens/color.ts"
import { KNOWN_FAILS, MUST_PASS, THRESHOLD } from "../../src/design-system/tokens/contrast-pairs.ts"
import { colors, durations, springs } from "../../src/design-system/tokens/tokens.gen.ts"
import { SWIFT_COLOR_NAMES } from "../../src/design-system/tokens/web-extras.ts"
import { checkGenerator } from "../check-generated.ts"
import { repoRoot } from "../lib/repo.ts"
import { nativeDir, readNative } from "./extract-native.ts"
import { evaluateLinear, stepResponse } from "./lib/spring.ts"
import tokensGenerator from "./tokens.generator.ts"

const read = (p: string) => readFileSync(join(repoRoot, p), "utf8")
const json = (p: string) => JSON.parse(read(p))
const css = read("src/design-system/tokens/tokens.gen.css")
const nativeTokens = json("inputs/native-tokens.json")
const nativeMotion = json("inputs/native-motion.json")

/** The text of the first block whose selector line matches. */
function block(selector: string): string {
	const start = css.indexOf(`${selector} {`)
	if (start < 0) throw new Error(`no block ${selector}`)
	return css.slice(start, css.indexOf("\n\t}", start))
}
const themeBlock = block("@theme static")
const darkMedia = block(':root:not([data-theme="light"])')
const darkAttr = block('[data-theme="dark"]')
const lightAttr = block('[data-theme="light"]')
const declares = (text: string, name: string, value: string) =>
	text.includes(`--color-${name}: ${value};`)

describe("native parity", () => {
	const hasNative = existsSync(join(nativeDir(), "BunaNative/Theme/Theme.swift"))
	if (!hasNative) console.warn(`native-parity: SKIPPED, no native checkout at ${nativeDir()}`)
	it.skipIf(!hasNative)("inputs/ equal a fresh extraction from the native app", () => {
		const fresh = readNative()
		const data = ({ $source: _, ...rest }: Record<string, unknown>) => rest
		expect(data(nativeTokens)).toEqual(data(JSON.parse(JSON.stringify(fresh.tokens))))
		expect(data(nativeMotion)).toEqual(data(JSON.parse(JSON.stringify(fresh.motion))))
		expect(data(json("inputs/icon-manifest.json"))).toEqual(
			data(JSON.parse(JSON.stringify(fresh.icons))),
		)
	})
})

describe("generated outputs", () => {
	it("tokens.css and tokens.ts rebuild byte for byte from inputs/ alone", async () => {
		expect(await checkGenerator(tokensGenerator)).toEqual([])
	})
})

describe("colour values", () => {
	const assetCss = Object.entries(nativeTokens.swift.assets as Record<string, string>).map(
		([swift, asset]) => [SWIFT_COLOR_NAMES[swift], nativeTokens.colors[asset]] as const,
	)

	it("maps every Swift colour name to a CSS name", () => {
		const swiftNames = [
			...Object.keys(nativeTokens.swift.assets),
			...Object.keys(nativeTokens.swift.aliases),
		]
		expect(swiftNames.filter((n) => !SWIFT_COLOR_NAMES[n])).toEqual([])
	})

	it("copies every native colour exactly, light in @theme and dark in both dark blocks", () => {
		for (const [name, { light, dark }] of assetCss) {
			if (!name) throw new Error("unmapped asset")
			if (light === dark) continue
			expect(declares(themeBlock, name, light), `${name} light`).toBe(true)
			expect(declares(lightAttr, name, light), `${name} light island`).toBe(true)
			expect(declares(darkMedia, name, dark), `${name} dark (system)`).toBe(true)
			expect(declares(darkAttr, name, dark), `${name} dark (data-theme)`).toBe(true)
		}
	})

	it("attention-solid is native light attention, held constant (not a new colour)", () => {
		expect(colors["attention-solid"].light.hex).toBe(nativeTokens.colors.StatusAttention.light)
		expect(colors["attention-solid"].dark.hex).toBe(nativeTokens.colors.StatusAttention.light)
	})

	it("defines theme-invariant inks once, outside the theme blocks", () => {
		for (const name of ["ink-on-solid", "ink-on-bright", "logo", "attention-solid"]) {
			expect(themeBlock).toContain(`--color-${name}: #`)
			for (const b of [darkMedia, darkAttr, lightAttr]) expect(b).not.toContain(`--color-${name}:`)
		}
	})
})

describe("aliases stay aliases", () => {
	it("every Swift alias is a var() reference, never a copied value", () => {
		for (const [swift, target] of Object.entries(
			nativeTokens.swift.aliases as Record<string, string>,
		)) {
			const name = SWIFT_COLOR_NAMES[swift]
			const value = `var(--color-${SWIFT_COLOR_NAMES[target]})`
			expect(declares(themeBlock, name ?? "?", value), `${name} in @theme`).toBe(true)
			expect(
				declares(block(":root,\n\t[data-theme]"), name ?? "?", value),
				`${name} re-declared`,
			).toBe(true)
		}
	})

	it("has one green: the affirmative hex appears once per theme", () => {
		const { light, dark } = nativeTokens.colors.ActionAffirmative
		expect(themeBlock.split(light).length - 1).toBe(1)
		expect(darkAttr.split(dark).length - 1).toBe(1)
	})
})

describe("contrast", () => {
	const resolve = (name: string, theme: "light" | "dark", over = "card"): RGB => {
		const token = colors[name as keyof typeof colors]
		if (!token) throw new Error(`unknown colour token ${name}`)
		const { hex, alpha } = token[theme]
		if (alpha === 1) return parseHex(hex)
		return mix(parseHex(hex), resolve(over, theme), alpha)
	}

	for (const theme of ["light", "dark"] as const)
		for (const pair of MUST_PASS)
			it(`${theme}: ${pair.fg} on ${pair.bg} (${pair.where}) passes ${pair.kind}`, () => {
				const bg = resolve(pair.bg, theme, pair.over)
				const ratio = contrast(mixFg(pair.fg, theme, bg), bg)
				expect(ratio).toBeGreaterThanOrEqual(THRESHOLD[pair.kind])
			})

	function mixFg(name: string, theme: "light" | "dark", bg: RGB): RGB {
		const token = colors[name as keyof typeof colors]
		if (!token) throw new Error(`unknown colour token ${name}`)
		const { hex, alpha } = token[theme]
		return alpha === 1 ? parseHex(hex) : mix(parseHex(hex), bg, alpha)
	}

	for (const f of KNOWN_FAILS)
		it(`${f.theme}: native ${f.fg} on ${f.bg} stays a recorded fail (${f.ratio}); the web uses ${f.use}`, () => {
			const bg = resolve(f.bg, f.theme, f.over)
			const ratio = contrast(mixFg(f.fg, f.theme, bg), bg)
			expect(ratio).toBe(f.ratio)
			expect(ratio).toBeLessThan(THRESHOLD[f.kind])
		})
})

describe("motion", () => {
	const kebab = (s: string) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)
	const settle = (r: number, z: number) => {
		let last = 0
		for (let t = 0; t < r * 6; t += 0.0002)
			if (Math.abs(stepResponse({ response: r, dampingFraction: z }, t) - 1) > 0.001) last = t
		return last
	}
	const durationOf = (name: string) =>
		Number(css.match(new RegExp(`--dur-${name}: (\\d+)ms;`))?.[1] ?? Number.NaN)

	it("keeps every native duration raw, in ms", () => {
		for (const [name, seconds] of Object.entries(
			nativeMotion.durations as Record<string, number>,
		)) {
			expect(durationOf(kebab(name)), name).toBe(Math.round(seconds * 1000))
			expect(durations[name as keyof typeof durations]).toBe(Math.round(seconds * 1000))
		}
	})

	const cases: Array<[string, number, number, string]> = [
		...Object.entries(nativeMotion.durations as Record<string, number>)
			.filter(([n]) => n !== "drawerChain" && n !== "highlightFade")
			.map(
				([n, s]) =>
					[`snappy ${n}`, s, 1 - nativeMotion.snappyBounce, `snappy-${kebab(n)}`] as [
						string,
						number,
						number,
						string,
					],
			),
		...Object.entries(
			nativeMotion.springs as Record<string, { response: number; dampingFraction: number }>,
		).map(
			([n, s]) =>
				[`spring ${n}`, s.response, s.dampingFraction, `spring-${kebab(n)}`] as [
					string,
					number,
					number,
					string,
				],
		),
	]

	for (const [label, response, damping, token] of cases)
		it(`${label}: CSS linear() and the motion spring follow the SwiftUI step response`, () => {
			const easing = token.startsWith("snappy") ? "snappy" : token.replace("spring-", "")
			const curve = css.match(new RegExp(`--ease-${easing}: (linear\\([^)]*\\));`))?.[1] ?? ""
			const ms = durationOf(token)
			const analyticSettle = settle(response, damping)
			expect(Math.abs(ms / 1000 - analyticSettle) / analyticSettle).toBeLessThan(0.05)

			const physics = springs[token as keyof typeof springs]
			const generator = motionSpring({ keyframes: [0, 1], ...physics })
			let worstCss = 0
			let worstMotion = 0
			for (let i = 0; i <= 400; i++) {
				const p = i / 400
				const t = (p * ms) / 1000
				const truth = stepResponse({ response, dampingFraction: damping }, t)
				worstCss = Math.max(worstCss, Math.abs(evaluateLinear(curve, p) - truth))
				worstMotion = Math.max(worstMotion, Math.abs(generator.next(t * 1000).value - truth))
			}
			expect(worstCss).toBeLessThan(0.01)
			expect(worstMotion).toBeLessThan(0.01)
		})

	it("reduced motion neutralises every distance and caps every duration at 150ms", () => {
		const reduced = block("@media (prefers-reduced-motion: reduce)")
		for (const m of reduced.matchAll(/--dur-[\w-]+: (\d+)ms;/g))
			expect(Number(m[1])).toBeLessThanOrEqual(150)
		for (const name of [
			"press-scale",
			"press-scale-chrome",
			"pop-scale",
			"rise",
			"rise-md",
			"push-old-x",
		])
			expect(reduced).toMatch(new RegExp(`--${name}: (1|0px|0%);`))
		// Loops stop: the skeleton sheen and the steam hold still.
		expect(reduced).toContain("--animate-shimmer: none;")
		expect(reduced).toContain("--animate-steam: none;")
	})
})

describe("layout and type plumbing", () => {
	it("breakpoints share Tailwind's rem unit, so desktop: always sorts after sm:", async () => {
		const { compile } = await import("@tailwindcss/node")
		const base = join(repoRoot, "src/design-system/styles")
		const compiler = await compile(read("src/design-system/styles/app.css"), {
			base,
			onDependency: () => {},
		})
		const out = compiler.build(["desktop:p-8", "sm:p-4", "split:p-12", "md:p-6"])
		// sm 640, desktop 700, md 768, split 1000: sorted by width whatever the unit.
		const order = ["sm:p-4", "desktop:p-8", "md:p-6", "split:p-12"].map((c) =>
			out.indexOf(`.${c.replace(":", "\\:")}`),
		)
		expect(order.every((i) => i > 0)).toBe(true)
		expect([...order].sort((a, b) => a - b)).toEqual(order)
		expect(themeBlock).toMatch(/--breakpoint-desktop: 43\.75rem;/)
	})

	it("both densities are explicit, so a comfortable island works inside compact", () => {
		expect(css).toContain('[data-density="comfortable"] {')
		expect(block('[data-density="comfortable"]')).toContain(
			"--text-title: calc(var(--type-unit) * 1.75);",
		)
	})

	it("on touch, a form field never renders a type role under 16px (iOS would zoom)", () => {
		const coarse = block("@media (pointer: coarse)")
		for (const density of ["comfortable", "compact"])
			expect(coarse).toContain(`[data-density="${density}"] :where(input, textarea, select) {`)
		expect(coarse).toMatch(/--text-body: max\(16px, calc\(var\(--type-unit\) \* 0\.875\)\);/)
		expect(coarse).toMatch(/--text-caption: max\(16px, calc\(var\(--type-unit\) \* 0\.75\)\);/)
	})

	it("app.css never pins the root font size (iOS Dynamic Type sets it)", () => {
		const html = read("src/design-system/styles/app.css").match(/\n\thtml \{[^}]*\}/)?.[0] ?? ""
		expect(html).not.toBe("")
		expect(html).not.toMatch(/font-size|font:/)
	})
})
