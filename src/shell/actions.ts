// The shell's actions (ADR 0005): moving between rooms and opening the shell's own surfaces. Keys,
// the palette, + tiles, tests and a browser agent all run these by name; nothing in the shell
// calls the router or opens an overlay any other way. Small and always needed, so the handlers ship
// with the first chunk instead of loading on first use.

import { z } from "zod/mini"
import { type ActionHandler, type Done, defineAction } from "@/actions"
import { assistantAvailable } from "@/backend"
import type { ThemePreference } from "@/design-system/theme"
import { instant, navigation, ROOM } from "./action-kinds"
import { openAsk, planAhead } from "./ask-actions"
import { noteNavigationSource } from "./nav-motion"
import { plusTitle } from "./plus-press"
import { shellPreferences } from "./preferences"
import { currentHref, leaveSettings } from "./router-port"
import { foldSidebar } from "./sidebar-actions"
import { type Overlay, shellUi } from "./ui-store"

function go(path: string, summary: string): ActionHandler<Record<string, never>> {
	return {
		async run(ctx): Promise<Done> {
			shellUi.closeAll()
			noteNavigationSource(ctx.source)
			ctx.navigate(path)
			return { ok: true, summary }
		},
	}
}

function open(overlay: Overlay, summary: string): ActionHandler<Record<string, never>> {
	return {
		async run(ctx): Promise<Done> {
			// A second press of the same key closes it again (⌘K, C and ? toggle).
			if (shellUi.get()[overlay]) shellUi.close(overlay)
			else shellUi.open(overlay, instant(ctx))
			return { ok: true, summary }
		},
	}
}

// Room names are proper names in the UI, so the go_* titles are the bare names (the palette files
// them under "Go to"); "Go to plan" would read as a different thing.
const room = { ...navigation, phase: "orient" } as const

export const goPlan = defineAction({
	...room,
	name: "go_plan",
	title: "Plan",
	description:
		"Use when the person wants to see the household's Plan: the upcoming meals on the rolling horizon and the History of past ones.",
	shortcut: { ...ROOM, key: "p" },
	load: async () => ({ default: go("/plan", "Plan") }),
})

export const goShopping = defineAction({
	...room,
	name: "go_shopping",
	title: "Shopping",
	description:
		"Use when the person wants to see the Shopping list (the groceries to buy) or the Pantry of what the household already has.",
	shortcut: { ...ROOM, key: "s" },
	load: async () => ({ default: go("/shopping", "Shopping") }),
})

export const goLibrary = defineAction({
	...room,
	name: "go_library",
	title: "Library",
	description:
		"Use when the person wants to see the household's Library of saved recipes, its collections and its imports.",
	shortcut: { ...ROOM, key: "l" },
	load: async () => ({ default: go("/library", "Library") }),
})

export const goSettings = defineAction({
	...room,
	name: "go_settings",
	title: "Settings",
	description:
		"Use when the person wants their settings: look, units, shortcuts, household members and invites, the agents they connected, and their account.",
	load: async () => ({ default: go("/settings", "Settings") }),
})

export const closeSettings = defineAction({
	...room,
	name: "close_settings",
	title: "Close settings",
	description:
		"Use when the person is done with their settings and wants the page they opened them from.",
	available: () => /^\/settings(\/|$)/.test(new URL(currentHref()).pathname),
	load: async () => ({
		default: {
			async run(ctx): Promise<Done> {
				noteNavigationSource(ctx.source)
				if (!leaveSettings()) ctx.navigate("/plan")
				return { ok: true, summary: "Settings closed" }
			},
		},
	}),
})

export const openPlus = defineAction({
	...navigation,
	name: "open_plus",
	// Read when shown (the palette, the Shortcuts sheet): the assistant's answer comes after this loads.
	get title() {
		return plusTitle(assistantAvailable())
	},
	description:
		"Use when the person wants the main actions of the page they are on (the + sheet), or to ask Buna from its field.",
	shortcut: { ...ROOM, key: "c" },
	load: async () => ({ default: open("plus", "Add") }),
})

export const openPalette = defineAction({
	...navigation,
	name: "open_palette",
	title: "Search and commands",
	description:
		"Use when the person wants to find a command by name and run it from the keyboard (the command palette).",
	shortcut: { ...ROOM, key: "mod+k" },
	load: async () => ({ default: open("palette", "Search and commands") }),
})

export const showShortcuts = defineAction({
	...navigation,
	name: "show_shortcuts",
	title: "Keyboard shortcuts",
	description: "Use when the person wants to see every keyboard shortcut the app answers to.",
	shortcut: { ...ROOM, key: "?" },
	load: async () => ({ default: open("shortcuts", "Keyboard shortcuts") }),
})

// Device preferences: local to this browser, no backend write, kept from browser agents.
const preference = {
	phase: "ui",
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "natural",
	agent: false,
} as const

const themeInput = z.strictObject({
	theme: z
		.enum(["system", "light", "dark"])
		.check(z.describe("system follows the device; light or dark holds on this device.")),
})

export const setTheme = defineAction({
	...preference,
	input: themeInput,
	name: "set_theme",
	title: "Change the theme",
	description:
		"Use when the person wants this device in light or dark, or back to following the system. Changes this device only.",
	load: async () => ({
		default: {
			async run(_ctx, input: { theme: ThemePreference }): Promise<Done> {
				shellPreferences.set({ theme: input.theme })
				return { ok: true, summary: "Theme changed" }
			},
		},
	}),
})

const keysInput = z.strictObject({
	enabled: z
		.boolean()
		.check(z.describe("true turns single-letter shortcuts on, false turns them off.")),
})

export const setSingleLetterShortcuts = defineAction({
	...preference,
	input: keysInput,
	name: "set_single_letter_shortcuts",
	title: "Turn single-letter shortcuts on or off",
	description:
		"Use when the person wants single-letter keyboard shortcuts (P, S, L, A, C, ?) on or off on this device. ⌘K always works.",
	load: async () => ({
		default: {
			async run(_ctx, input: { enabled: boolean }): Promise<Done> {
				shellPreferences.set({ singleKeys: input.enabled })
				return { ok: true, summary: input.enabled ? "Shortcuts on" : "Shortcuts off" }
			},
		},
	}),
})

/** Every shell action, for the catalogue (src/app/catalog.ts). */
export const shellActions = [
	goPlan,
	goShopping,
	goLibrary,
	goSettings,
	closeSettings,
	openAsk,
	planAhead,
	openPlus,
	openPalette,
	showShortcuts,
	setTheme,
	setSingleLetterShortcuts,
	foldSidebar,
] as const
