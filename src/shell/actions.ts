// The shell's actions (ADR 0005): moving between rooms and opening the shell's own surfaces. Keys,
// the palette, + tiles, tests and later a browser agent all run these by name; nothing in the shell
// calls the router or opens an overlay any other way. Small and always needed, so the handlers ship
// with the first chunk instead of loading on first use.
import { z } from "zod/mini"
import { type ActionContext, type ActionHandler, type Done, defineAction } from "@/actions"
import type { ThemePreference } from "@/design-system/theme"
import { seedAskDraft } from "@/domains/chat"
import { noteNavigationSource } from "./nav-motion"
import { shellPreferences } from "./preferences"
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

/**
 * Where the app is now. The router moves its location the moment it navigates and writes the
 * address bar a microtask later, so a handler reading `window.location` can act on a page the app
 * has already left (a receipt in the phone's Ask sheet closes the sheet, then opens its meal; a
 * close read from the address bar sent the person back to the bare page). The shell binds the
 * router's reading (AppShell); until then, and in unit tests, the address bar.
 */
let currentHref: () => string = () => window.location.href

export function bindCurrentHref(read: (() => string) | null): void {
	currentHref = read ?? (() => window.location.href)
}

const askHandler: ActionHandler<z.output<typeof askInput>> = {
	async run(ctx, input): Promise<Done> {
		const url = new URL(currentHref())
		const isOpen = url.searchParams.get("ask") === "1"
		const next = input.draft ? true : (input.open ?? !isOpen)
		shellUi.closeAll()
		if (input.draft) await seedAskDraft(input.draft)
		if (next === isOpen) return { ok: true, summary: next ? "Ask Buna is open" : "Closed" }
		if (next) url.searchParams.set("ask", "1")
		else url.searchParams.delete("ask")
		noteNavigationSource(ctx.source)
		ctx.navigate(`${url.pathname}${url.search}${url.hash}`)
		return { ok: true, summary: next ? "Ask Buna is open" : "Closed" }
	},
}

export const openAsk = defineAction({
	...navigation,
	input: askInput,
	name: "open_ask",
	title: "Ask Buna",
	description:
		"Use when the person wants to type to Buna from where they are: opens the Ask panel on desktop or the Ask sheet on a phone, without leaving the page. A draft puts an ask in the field for them to send.",
	shortcut: { ...ROOM, key: "a" },
	load: async () => ({ default: askHandler }),
})

/** What Plan ahead types into Ask (native AppTabView onPlanAhead): the days ahead, never a week. */
const PLAN_AHEAD_ASK = "Plan the next few days"

/** The Plan's door to the agent (native PlusMenuPages.plan "Plan ahead", a stand-in there too):
 *  Ask opens with the ask typed in, for the person to send. Plan's own links run it by name. */
export const planAhead = defineAction({
	...navigation,
	phase: "plan",
	name: "plan_ahead",
	title: "Plan ahead",
	description:
		"Use when the person wants Buna to plan the next few days: opens Ask Buna with that ask typed in, for them to send.",
	plusTile: { room: "plan", order: 2, icon: "sparkles", label: "Plan ahead", gate: "ai" },
	load: async () => ({
		default: { run: (ctx) => askHandler.run(ctx, { draft: PLAN_AHEAD_ASK }) },
	}),
})

export const openPlus = defineAction({
	...navigation,
	name: "open_plus",
	title: "Add or ask",
	description:
		"Use when the person wants the main actions of the page they are on (the + sheet), or to ask Buna from its field.",
	shortcut: { ...ROOM, key: "c" },
	load: async () => ({ default: open("plus", "Add or ask") }),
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
	openAsk,
	planAhead,
	openPlus,
	openPalette,
	showShortcuts,
	setTheme,
	setSingleLetterShortcuts,
] as const
