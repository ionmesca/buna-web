// The shell's actions (ADR 0005): moving between rooms and opening the shell's own surfaces. Keys,
// the palette, + tiles, tests and a browser agent all run these by name; nothing in the shell
// calls the router or opens an overlay any other way. Small and always needed, so the handlers ship
// with the first chunk instead of loading on first use.

import { z } from "zod/mini"
import { type ActionContext, type ActionHandler, type Done, defineAction } from "@/actions"
import { assistantAvailable } from "@/backend"
import type { ThemePreference } from "@/design-system/theme"
import { seedAskDraft } from "@/domains/chat"
import { currentFrame } from "./frame"
import { noteNavigationSource } from "./nav-motion"
import { plusTitle } from "./plus-press"
import { shellPreferences } from "./preferences"
import { currentHref, leaveSettings } from "./router-port"
import { foldSidebar } from "./sidebar-actions"
import { type Overlay, shellUi } from "./ui-store"

const noInput = z.strictObject({})

/** Keyboard, palette, voice, tests and agents open surfaces at once; a pointer gets the motion. */
const instant = (ctx: ActionContext) => ctx.source !== "pointer" && ctx.source !== "plus"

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

const ROOM = { scope: "global" } as const
const navigation = {
	phase: "ui",
	input: noInput,
	effect: "navigate",
	risk: "read",
	confirm: "none",
	idempotent: "natural",
} as const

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
		"Use when the person wants their settings: theme, units, keyboard, household members and invites, connected apps, and their account.",
	load: async () => ({ default: go("/settings", "Settings") }),
})

/** The backend's limit for one chat message (Chat's MESSAGE_LIMIT). */
const DRAFT_LIMIT = 2000

const askInput = z
	.strictObject({
		open: z
			.optional(z.boolean())
			.check(z.describe("true opens Ask Buna, false closes it; leave out to toggle.")),
		draft: z
			.optional(z.string().check(z.trim(), z.minLength(1), z.maxLength(DRAFT_LIMIT)))
			.check(
				z.describe(
					"Words for the Ask field, replacing what was typed. Never sent by themselves: the person sends them. Opens Ask Buna.",
				),
			),
	})
	.check(
		z.refine((input) => !(input.draft && input.open === false), {
			message: "A draft opens Ask Buna, so it cannot come with open: false.",
		}),
	)

export const closeSettings = defineAction({
	...room,
	name: "close_settings",
	title: "Close settings",
	description:
		"Use when the person is done with their settings and wants the page they opened them from.",
	// The phone's Settings is a page over the rooms; on desktop the sidebar stays beside it.
	available: () => currentFrame() === "mobile" && new URL(currentHref()).pathname === "/settings",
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

const askHandler: ActionHandler<z.output<typeof askInput>> = {
	async run(ctx, input): Promise<Done> {
		const url = new URL(currentHref())
		// Beside the page on desktop (`?ask=1`); a phone has no beside, so there Ask is the Chat room.
		const phone = currentFrame() === "mobile"
		const isOpen = phone ? url.pathname === "/chat" : url.searchParams.get("ask") === "1"
		const next = input.draft ? true : (input.open ?? (phone || !isOpen))
		shellUi.closeAll()
		if (input.draft) await seedAskDraft(input.draft)
		const done: Done = { ok: true, summary: next ? "Ask Buna is open" : "Closed" }
		if (next === isOpen || (phone && !next)) return done
		if (next) url.searchParams.set("ask", "1")
		else url.searchParams.delete("ask")
		shellUi.pace(instant(ctx))
		noteNavigationSource(ctx.source)
		ctx.navigate(phone ? "/chat" : `${url.pathname}${url.search}${url.hash}`)
		return done
	},
}

export const openAsk = defineAction({
	...navigation,
	input: askInput,
	name: "open_ask",
	available: assistantAvailable,
	title: "Ask Buna",
	description:
		"Use when the person wants to type to Buna from where they are: opens the Ask panel beside the page on desktop, or Chat on a phone. A draft puts an ask in the field for them to send.",
	shortcut: { ...ROOM, key: "a" },
	load: async () => ({ default: askHandler }),
})

/** What Plan ahead types into Ask (native AppTabView onPlanAhead): the days ahead, never a week. */
const PLAN_AHEAD_ASK = "Plan the next few days"

/** The Plan's door to the agent (native PlusMenuPages.plan "Plan ahead", a stand-in there too):
 *  Ask opens with the ask typed in, for the person to send. Without Buna's assistant, a
 *  sheet has the words to send the person's own agent, or the way to connect one. Plan's own links run it by name. */
export const planAhead = defineAction({
	...navigation,
	phase: "plan",
	name: "plan_ahead",
	title: "Plan ahead",
	description:
		"Use when the person wants the next few days planned: opens Ask Buna with that ask typed in, for them to send, or shows what to ask their own agent where Buna has no assistant.",
	plusTile: { room: "plan", order: 2, icon: "sparkles", label: "Plan ahead", gate: "ai" },
	// The copy is chosen here, not in run: a copy that can't load after a deploy is then the runner's
	// "Buna has been updated" rather than a failure.
	load: async () =>
		assistantAvailable()
			? { default: { run: (ctx) => askHandler.run(ctx, { draft: PLAN_AHEAD_ASK }) } }
			: import("./plan-ahead").then((module) => ({ default: { run: module.openPlanAhead } })),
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
