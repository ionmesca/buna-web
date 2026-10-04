import type { StorybookConfig } from "@storybook/react-vite"

// Shared UI remains the normal story surface (ADR 0007). The migration also requests the four
// auth screen stories for hosted/self-host visual review.
const config: StorybookConfig = {
	stories: [
		"../src/design-system/**/*.mdx",
		"../src/design-system/**/*.stories.@(ts|tsx)",
		"../src/domains/session/ui/*.stories.tsx",
	],
	addons: ["@storybook/addon-vitest", "@storybook/addon-a11y", "@storybook/addon-docs"],
	framework: "@storybook/react-vite",
	core: { disableTelemetry: true },
}

export default config
