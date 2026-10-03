import type { StorybookConfig } from "@storybook/react-vite"

// Storybook covers shared UI only: src/design-system (ADR 0007). Screens are tested by domain
// tests and e2e journeys, not stories.
const config: StorybookConfig = {
	stories: ["../src/design-system/**/*.mdx", "../src/design-system/**/*.stories.@(ts|tsx)"],
	addons: ["@storybook/addon-vitest", "@storybook/addon-a11y", "@storybook/addon-docs"],
	framework: "@storybook/react-vite",
	core: { disableTelemetry: true },
}

export default config
