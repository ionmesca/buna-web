import type { StorybookConfig } from "@storybook/react-vite"

// Shared UI (ADR 0007), the shell's parts and whole screens, and each domain's own parts
// (docs/decisions/2026-12-24-stories-for-every-layer.md).
const config: StorybookConfig = {
	stories: [
		"../src/design-system/**/*.mdx",
		"../src/design-system/**/*.stories.@(ts|tsx)",
		"../src/shell/*.stories.tsx",
		"../src/domains/*/ui/*.stories.tsx",
	],
	addons: ["@storybook/addon-vitest", "@storybook/addon-a11y", "@storybook/addon-docs"],
	framework: "@storybook/react-vite",
	core: { disableTelemetry: true },
}

export default config
