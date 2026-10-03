import type { Meta, StoryObj } from "@storybook/react-vite"
import { useLayoutEffect, useRef, useState } from "react"
import { expect, waitFor } from "storybook/test"
import { contrast, over, parseCssColor, type RGB } from "../tokens/color"
import { type ContrastPair, KNOWN_FAILS, MUST_PASS, THRESHOLD } from "../tokens/contrast-pairs"

// Live contrast: every pair the design system renders, measured from the computed styles of the
// page you are looking at (so it follows the theme and any island). The unit suite asserts the same
// pairs from the token values; this proves the rendered CSS agrees.

function solid(value: string, ground: RGB): RGB {
	const { rgb, alpha } = parseCssColor(value)
	return alpha < 1 ? over(rgb, alpha, ground) : rgb
}

function measure(row: HTMLElement): number {
	const [groundEl, bgEl, fgEl] = [...row.querySelectorAll<HTMLElement>("[data-layer]")]
	if (!groundEl || !bgEl || !fgEl) return 0
	const ground = solid(getComputedStyle(groundEl).backgroundColor, [255, 255, 255])
	const bg = solid(getComputedStyle(bgEl).backgroundColor, ground)
	const fg = solid(getComputedStyle(fgEl).color, bg)
	return contrast(fg, bg)
}

function Row({ pair }: { pair: ContrastPair }) {
	const ref = useRef<HTMLTableRowElement>(null)
	const [ratio, setRatio] = useState(0)
	useLayoutEffect(() => {
		if (ref.current) setRatio(measure(ref.current))
	}, [])
	const need = THRESHOLD[pair.kind]
	const ok = ratio >= need
	return (
		<tr ref={ref} data-ratio={ratio} data-need={need} className="border-t border-divider">
			<td className="py-xs pr-sm">
				<span
					data-layer="ground"
					className="inline-block rounded-chip p-0.5"
					style={{ background: `var(--color-${pair.over ?? "card"})` }}
				>
					<span
						data-layer="bg"
						className="inline-block rounded-chip px-sm py-xs"
						style={{ background: `var(--color-${pair.bg})` }}
					>
						<span
							data-layer="fg"
							className="text-footnote font-semibold"
							style={{ color: `var(--color-${pair.fg})` }}
						>
							{pair.kind === "text" ? (
								"Aa ⅓ cup"
							) : (
								<svg aria-hidden="true" viewBox="0 0 12 12" className="inline size-3">
									<circle cx="6" cy="6" r="6" fill="currentColor" />
								</svg>
							)}
						</span>
					</span>
				</span>
			</td>
			<td className="py-xs pr-sm text-caption">
				{pair.fg} on {pair.bg}
				<span className="block text-label-secondary">{pair.where}</span>
			</td>
			<td className="tabular py-xs pr-sm text-right text-footnote">{ratio.toFixed(2)}</td>
			<td className="py-xs text-caption text-label-secondary">
				{ok ? `meets ${need}` : `below ${need}`}
			</td>
		</tr>
	)
}

function ContrastTable({ pairs }: { pairs: ContrastPair[] }) {
	return (
		<table className="w-full max-w-3xl border-collapse text-left">
			<thead>
				<tr className="text-caption text-label-secondary">
					<th className="pb-xs font-medium">Sample</th>
					<th className="pb-xs font-medium">Pair</th>
					<th className="pb-xs text-right font-medium">Ratio</th>
					<th className="pb-xs font-medium">WCAG</th>
				</tr>
			</thead>
			<tbody>
				{pairs.map((p) => (
					<Row key={`${p.fg}/${p.bg}/${p.over ?? ""}/${p.where}`} pair={p} />
				))}
			</tbody>
		</table>
	)
}

const meta = {
	title: "Foundations/Contrast",
	component: ContrastTable,
	args: { pairs: MUST_PASS },
} satisfies Meta<typeof ContrastTable>

export default meta
type Story = StoryObj<typeof meta>

async function everyRowMeetsItsThreshold(canvasElement: HTMLElement) {
	const rows = [...canvasElement.querySelectorAll<HTMLElement>("tr[data-ratio]")]
	await waitFor(() => expect(rows.every((r) => Number(r.dataset.ratio) > 0)).toBe(true))
	const failing = rows
		.filter((r) => Number(r.dataset.ratio) < Number(r.dataset.need))
		.map((r) => `${r.children[1]?.textContent} ${r.dataset.ratio}`)
	await expect(failing).toEqual([])
}

export const Light: Story = {
	globals: { theme: "light" },
	play: ({ canvasElement }) => everyRowMeetsItsThreshold(canvasElement),
}

export const Dark: Story = {
	globals: { theme: "dark" },
	play: ({ canvasElement }) => everyRowMeetsItsThreshold(canvasElement),
}

/** Native pairs that miss AA. The web never renders them as text: each has a composed replacement
 * (error-ink, attention-solid). Shown here so nobody reaches for them by accident. Axe would rightly
 * flag these samples, so this story opts out of the a11y test; the ratios are pinned in tokens.test. */
export const KnownFails: Story = {
	args: { pairs: KNOWN_FAILS },
	parameters: { a11y: { test: "off" } },
	render: (args) => (
		<div className="flex flex-col gap-md">
			{(["light", "dark"] as const).map((theme) => (
				<section key={theme} data-theme={theme} className="rounded-card bg-background p-md">
					<h2 className="pb-xs text-subtitle-strong">{theme}</h2>
					<ContrastTable pairs={args.pairs.filter((p) => "theme" in p && p.theme === theme)} />
				</section>
			))}
		</div>
	),
}
