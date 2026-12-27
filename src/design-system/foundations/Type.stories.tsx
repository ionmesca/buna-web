import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect } from "storybook/test"
import { typeRoles } from "../tokens/tokens.gen"

// Figtree, the native type roles. Comfortable = the native sizes (phone); compact = the desktop
// frame. Each role is one utility (text-title, text-row-title, …) that sets size, line height,
// tracking and weight together, so a screen never assembles type by hand.

// Literal class names so Tailwind generates each one.
const CLASS: Record<string, string> = {
	title: "text-title",
	heading: "text-heading",
	rowTitle: "text-row-title",
	body: "text-body",
	tab: "text-tab",
	subtitle: "text-subtitle",
	subtitleStrong: "text-subtitle-strong",
	groupLabel: "text-group-label",
	footnote: "text-footnote",
	caption: "text-caption",
	diff: "text-diff font-mono",
	display: "text-display",
	reading: "text-reading",
	micro: "text-micro",
}
const roles = Object.keys(CLASS)

type Metrics = { size: number; lineHeight: number; weight: number }
type TypeSpec = { comfortable: Metrics; compact: Metrics }

const SAMPLES: Record<string, string> = {
	title: "This week",
	heading: "Cloud Plus",
	rowTitle: "Lemony chickpea stew",
	body: "Simmer until the chickpeas soften, about 20 minutes.",
	tab: "Plan",
	subtitle: "Serves 4 · 35 min",
	subtitleStrong: "Tonight",
	groupLabel: "Produce",
	footnote: "Added by Ana, 2 hours ago",
	caption: "⅓ cup olive oil · ⅛ tsp salt · ≈ 450 g",
	diff: "+ 2 cloves garlic",
	display: "Your agent plans, you cook",
	reading: "Stir in the garlic and crushed tomatoes, then simmer until thick and glossy.",
	micro: "3",
}

function Role({ role }: { role: string }) {
	const spec = (typeRoles as Record<string, TypeSpec | undefined>)[role]
	const sizes = spec
		? `${spec.comfortable.size}/${spec.comfortable.lineHeight} · ${spec.compact.size}/${spec.compact.lineHeight} · ${spec.comfortable.weight}`
		: "web role"
	return (
		<div className="grid grid-cols-1 gap-xs border-t border-divider py-sm sm:grid-cols-[160px_1fr]">
			<div className="flex flex-col">
				<code className="text-caption">{CLASS[role]?.split(" ")[0]}</code>
				<span className="tabular text-caption text-label-secondary">{sizes}</span>
			</div>
			<p className={CLASS[role]} data-role={role}>
				{SAMPLES[role]}
			</p>
		</div>
	)
}

function TypeScale() {
	return (
		<div className="flex max-w-3xl flex-col">
			{roles.map((r) => (
				<Role key={r} role={r} />
			))}
		</div>
	)
}

const meta = {
	title: "Foundations/Type",
	component: TypeScale,
} satisfies Meta<typeof TypeScale>

export default meta
type Story = StoryObj<typeof meta>

export const Scale: Story = {
	tags: ["visual"],
	play: async ({ canvasElement }) => {
		const body = canvasElement.querySelector<HTMLElement>('[data-role="body"]')
		await expect(getComputedStyle(body as HTMLElement).fontFamily).toMatch(/^"?Figtree/)
		// The self-hosted face actually loads (not a system fallback that happens to match).
		const faces = await document.fonts.load('17px "Figtree"', "Șț⅓")
		await expect(faces.length).toBeGreaterThan(0)
	},
}

/** Both densities side by side: compact is what the desktop frame sets on <html>. */
export const Densities: Story = {
	render: () => (
		<div className="grid grid-cols-1 gap-xl lg:grid-cols-2">
			{(["comfortable", "compact"] as const).map((d) => (
				<section key={d} data-density={d} className="flex flex-col">
					<h2 className="pb-xs text-group-label text-label-secondary">{d}</h2>
					<TypeScale />
				</section>
			))}
		</div>
	),
	play: async ({ canvasElement }) => {
		const [comfortable, compact] = [...canvasElement.querySelectorAll('[data-role="title"]')]
		await expect(getComputedStyle(comfortable as Element).fontSize).toBe("28px")
		await expect(getComputedStyle(compact as Element).fontSize).toBe("24px")
	},
}

/** Recipe text: fractions, Romanian diacritics, approximations and tabular figures in Figtree. */
export const Glyphs: Story = {
	tags: ["visual"],
	render: () => (
		<div className="flex max-w-2xl flex-col gap-md">
			<p className="text-title">Ciorbă de perișoare</p>
			<p className="text-body">
				½ cup rice · ⅓ cup dill · ¼ tsp pepper · ⅛ tsp salt · ≈ 2 l stock · 180 °C
			</p>
			<p className="text-body">Șase linguri de smântână, țelină și pătrunjel</p>
			<div className="tabular grid w-fit grid-cols-2 gap-x-lg text-body">
				<span>Prep</span>
				<span className="text-right">15 min</span>
				<span>Cook</span>
				<span className="text-right">110 min</span>
				<span>Total</span>
				<span className="text-right">125 min</span>
			</div>
			<p className="max-w-prose text-body leading-prose">
				Long-form reading (recipe steps, notes) uses the 1.5 prose leading and a 65 character
				measure. Everything else keeps the native line heights so lists stay dense.
			</p>
		</div>
	),
}
