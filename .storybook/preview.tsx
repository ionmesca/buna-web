import type { Decorator, Preview } from "@storybook/react-vite"
import { expect, waitFor } from "storybook/test"
import { iconsReady } from "../src/design-system/icons/Icon"
import "../src/design-system/styles/app.css"
import "../src/shell/shell.css"

// Every story runs in each mode through globals, so a story file never repeats them
// (scripts/check-stories.ts): theme (light, dark, or both side by side), type density
// (comfortable = native/mobile, compact = desktop) and the viewport (phone 390, desktop 1280).
type Theme = "light" | "dark" | "both"

const withTheme: Decorator = (Story, context) => {
	const theme = (context.globals.theme ?? "light") as Theme
	const density = (context.globals.density ?? "comfortable") as string
	const root = document.documentElement
	root.dataset.density = density
	if (theme === "both") {
		root.dataset.theme = "light"
		return (
			<div className="grid grid-cols-1 sm:grid-cols-2">
				{(["light", "dark"] as const).map((t) => (
					<section
						key={t}
						data-theme={t}
						className="min-h-dvh bg-background p-5 text-label-primary"
						aria-label={`${t} theme`}
					>
						<Story />
					</section>
				))}
			</div>
		)
	}
	root.dataset.theme = theme
	return <Story />
}

/** Every phone sheet where it ends up: a story is checked after this (axe reads the contrast), never
 *  over the page the sheet rises across. A sheet has its driver once the code that moves it is here,
 *  and until then it has no place yet. */
const sheetsAtRest = () =>
	waitFor(
		() => {
			for (const sheet of document.querySelectorAll('[data-shape="drawer"]')) {
				expect(sheet).toHaveAttribute("data-driver")
				expect(sheet.getAnimations()).toHaveLength(0)
			}
		},
		{ timeout: 5000 },
	)

const preview: Preview = {
	decorators: [withTheme],
	afterEach: sheetsAtRest,
	// The app loads most icon art after its first chunk; a story renders once it is all there, so a
	// shot or an axe pass never sees an empty icon box.
	loaders: [async () => ({ icons: await iconsReady() })],
	globalTypes: {
		theme: {
			description: "Colour theme",
			toolbar: {
				title: "Theme",
				icon: "contrast",
				items: [
					{ value: "light", title: "Light" },
					{ value: "dark", title: "Dark" },
					{ value: "both", title: "Side by side" },
				],
				dynamicTitle: true,
			},
		},
		density: {
			description: "Type density",
			toolbar: {
				title: "Density",
				icon: "paragraph",
				items: [
					{ value: "comfortable", title: "Comfortable (phone)" },
					{ value: "compact", title: "Compact (desktop)" },
				],
				dynamicTitle: true,
			},
		},
	},
	initialGlobals: { theme: "light", density: "comfortable" },
	parameters: {
		layout: "padded",
		backgrounds: { disable: true },
		viewport: {
			options: {
				phone: { name: "Phone 390", styles: { width: "390px", height: "844px" }, type: "mobile" },
				desktop: {
					name: "Desktop 1280",
					styles: { width: "1280px", height: "800px" },
					type: "desktop",
				},
			},
		},
		controls: { matchers: { color: /(background|color)$/i, date: /Date$/i } },
		// Axe violations fail the story test (plan 1.10: no rule disabled globally).
		a11y: { test: "error" },
	},
}

export default preview
