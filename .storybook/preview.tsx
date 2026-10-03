import type { Preview } from "@storybook/react-vite"
import "../src/design-system/styles/app.css"

const preview: Preview = {
	parameters: {
		controls: {
			matchers: {
				color: /(background|color)$/i,
				date: /Date$/i,
			},
		},
		// Axe violations fail the story test (plan 1.10: no rule disabled globally).
		a11y: { test: "error" },
	},
}

export default preview
