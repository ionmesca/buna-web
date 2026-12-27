// Tokens as the browser computes them: both themes, a nested [data-theme] island (aliases must
// recompute there), both type densities, the self-hosted Figtree, and rendered contrast.
import "../styles/app.css"
import { afterEach, describe, expect, it } from "vitest"
import { render } from "vitest-browser-react"
import { contrast, parseCssColor } from "./color"

const rgb = (hex: string) => {
	const h = hex.replace("#", "")
	return `rgb(${[0, 2, 4].map((i) => Number.parseInt(h.slice(i, i + 2), 16)).join(", ")})`
}

function Probe() {
	return (
		<div>
			<div data-testid="card" className="bg-card text-label-secondary">
				card
			</div>
			<div data-testid="brand" className="bg-brand" />
			<div data-testid="divider" className="bg-divider" />
			<p data-testid="error" className="bg-card text-error-ink">
				error
			</p>
			<p data-testid="title" className="text-title">
				Title
			</p>
		</div>
	)
}

const style = (el: Element | null) => getComputedStyle(el as Element)
const byId = (root: ParentNode, id: string) => root.querySelector(`[data-testid="${id}"]`)

afterEach(() => {
	delete document.documentElement.dataset.theme
	delete document.documentElement.dataset.density
})

describe("tokens in the browser", () => {
	it("light: Buna roles resolve to the native light values", async () => {
		document.documentElement.dataset.theme = "light"
		const { container } = await render(<Probe />)
		expect(style(byId(container, "card")).backgroundColor).toBe(rgb("#FFFFFF"))
		expect(style(byId(container, "card")).color).toBe(rgb("#685E50"))
		expect(style(byId(container, "brand")).backgroundColor).toBe(rgb("#2B7C37"))
		expect(style(document.body).backgroundColor).toBe(rgb("#FAF7F2"))
	})

	it("dark via data-theme: values flip and aliases follow", async () => {
		document.documentElement.dataset.theme = "dark"
		const { container } = await render(<Probe />)
		expect(style(byId(container, "card")).backgroundColor).toBe(rgb("#2E2920"))
		expect(style(byId(container, "brand")).backgroundColor).toBe(rgb("#358540"))
		expect(style(document.documentElement).colorScheme).toBe("dark")
	})

	it("a dark island inside a light page recomputes aliases and derived roles", async () => {
		document.documentElement.dataset.theme = "light"
		const { container } = await render(
			<div data-theme="dark">
				<Probe />
			</div>,
		)
		expect(style(byId(container, "brand")).backgroundColor).toBe(rgb("#358540"))
		const divider = parseCssColor(style(byId(container, "divider")).backgroundColor)
		expect(divider.rgb.map(Math.round)).toEqual([0x3a, 0x34, 0x2c])
		expect(divider.alpha).toBeCloseTo(0.7, 2)
	})

	it("comfortable density is native size; compact is the desktop size", async () => {
		const { container } = await render(<Probe />)
		expect(style(byId(container, "title")).fontSize).toBe("28px")
		expect(style(byId(container, "title")).fontWeight).toBe("700")
		document.documentElement.dataset.density = "compact"
		expect(style(byId(container, "title")).fontSize).toBe("24px")
		const island = await render(
			<div data-density="comfortable">
				<Probe />
			</div>,
		)
		expect(style(byId(island.container, "title")).fontSize).toBe("28px")
	})

	it("rendered error text passes AA on a card in both themes", async () => {
		for (const theme of ["light", "dark"]) {
			document.documentElement.dataset.theme = theme
			const { container } = await render(<Probe />)
			const el = byId(container, "error")
			const ratio = contrast(
				parseCssColor(style(el).color).rgb,
				parseCssColor(style(el).backgroundColor).rgb,
			)
			expect(ratio).toBeGreaterThanOrEqual(4.5)
		}
	})

	it("named spacing never shrinks widths: max-w-xl is the stock 36rem, p-xl is native 20px", async () => {
		// Tailwind resolves w-/max-w-/min-w-/basis- through --spacing-* before --container-*, so the
		// native spacing names (xs…xl) would turn shadcn's `sm:max-w-lg` into 16px.
		const { container } = await render(
			<div>
				<div data-testid="max" className="max-w-xl" />
				<div data-testid="w" className="w-md" />
				<div data-testid="min" className="min-w-xs" />
				<div data-testid="basis" className="basis-sm" />
				<div data-testid="pad" className="p-xl gap-sm" />
			</div>,
		)
		expect(style(byId(container, "max")).maxWidth).toBe("576px")
		expect(style(byId(container, "w")).width).toBe("448px")
		expect(style(byId(container, "min")).minWidth).toBe("320px")
		expect(style(byId(container, "basis")).flexBasis).toBe("384px")
		expect(style(byId(container, "pad")).paddingTop).toBe("20px")
		expect(style(byId(container, "pad")).rowGap).toBe("8px")
	})

	it("Figtree is self-hosted and loads every weight from one variable file", async () => {
		await render(<Probe />)
		await document.fonts.load('300 16px "Figtree"')
		await document.fonts.load('900 16px "Figtree"')
		expect(document.fonts.check('600 16px "Figtree"')).toBe(true)
		expect(style(document.body).fontFamily).toMatch(/^"?Figtree"?, "Buna Inter Fallback"/)
	})
})
