import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect } from "storybook/test"
import { type ColorToken, colors } from "../tokens/tokens.gen"
import { NATIVE_ALPHA_COLORS, SWIFT_COLOR_NAMES, WEB_COLORS } from "../tokens/web-extras"

// Every colour role with its native name, both theme values and why it exists. Values are read
// from the generated tokens, so this page cannot drift from what the app renders.

const swiftOf = Object.fromEntries(Object.entries(SWIFT_COLOR_NAMES).map(([s, css]) => [css, s]))

const GROUPS: Array<[string, RegExp]> = [
	["Grounds", /^(background|card|surface|muted|bg-|material-)/],
	["Labels and lines", /^(label-|placeholder|separator|divider|ink-on-|focus-ring)/],
	[
		"Actions and selection",
		/^(action-|affirmative-|selection-|brand|logo-|fill-|chrome-|rank-|monogram-)/,
	],
	["Status", /^(status-|success-|attention-|warning-|error-|sentiment-)/],
	["Food", /^(macro-|tip-)/],
	["The sign-in table", /^(table-|guest-)/],
	["The days", /^(day-|sticker-)/],
	["Voice", /^voice-/],
	["Provider branding", /^(sign-in-|agent-)/],
	[
		"Overlays and photo",
		/^(scrim-|sheen|image-outline|picture-dim|overlay-|tooltip-|scroll-thumb)/,
	],
]

const names = Object.keys(colors) as ColorToken[]
const grouped = GROUPS.map(
	([title, pattern]) => [title, names.filter((n) => pattern.test(n))] as const,
)

function source(name: string): string {
	if (swiftOf[name]) return swiftOf[name]
	if (name in NATIVE_ALPHA_COLORS)
		return NATIVE_ALPHA_COLORS[name as keyof typeof NATIVE_ALPHA_COLORS]
	return WEB_COLORS[name]?.reason ?? ""
}

function value(name: ColorToken, theme: "light" | "dark") {
	const { hex, alpha } = colors[name][theme]
	return alpha < 1 ? `${hex} ${Math.round(alpha * 100)}%` : hex
}

function Swatch({ name }: { name: ColorToken }) {
	const native = Boolean(swiftOf[name]) || name in NATIVE_ALPHA_COLORS
	return (
		<li className="flex min-w-0 items-start gap-sm rounded-row bg-card p-sm shadow-hairline">
			<span
				className="size-11 shrink-0 rounded-chip shadow-image-outline"
				style={{ background: `var(--color-${name})` }}
			/>
			<span className="flex min-w-0 flex-col">
				<span className="text-footnote font-semibold">{name}</span>
				<span className="tabular text-caption text-label-secondary">
					{value(name, "light")} · {value(name, "dark")}
				</span>
				<span className="line-clamp-2 text-caption text-label-secondary">
					{native ? source(name) : `web: ${source(name)}`}
				</span>
			</span>
		</li>
	)
}

function Palette() {
	return (
		<div className="flex flex-col gap-xl">
			{grouped.map(([title, list]) => (
				<section key={title} className="flex flex-col gap-sm">
					<h2 className="text-subtitle-strong">{title}</h2>
					<ul className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-sm">
						{list.map((n) => (
							<Swatch key={n} name={n} />
						))}
					</ul>
				</section>
			))}
		</div>
	)
}

const meta = {
	title: "Foundations/Colors",
	component: Palette,
	parameters: { layout: "padded" },
} satisfies Meta<typeof Palette>

export default meta
type Story = StoryObj<typeof meta>

export const AllRoles: Story = {
	tags: ["visual"],
	play: async ({ canvasElement }) => {
		// Every role appears exactly once, so a new token cannot go undocumented here.
		const shown = [...canvasElement.querySelectorAll("li .font-semibold")].map((e) => e.textContent)
		await expect(new Set(shown).size).toBe(names.length)
		await expect(shown.length % names.length).toBe(0)
	},
}
