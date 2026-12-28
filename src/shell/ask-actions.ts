// The shell's two ways to the agent (ADR 0005), beside its others (actions.ts): Ask Buna from any page, and
// the Plan's door to whoever plans ahead.
import { z } from "zod/mini"
import { type ActionHandler, type Done, defineAction } from "@/actions"
import { assistantAvailable } from "@/backend"
import { seedAskDraft } from "@/domains/chat"
import { instant, navigation, ROOM } from "./action-kinds"
import { currentFrame } from "./frame"
import { noteNavigationSource } from "./nav-motion"
import { currentHref } from "./router-port"
import { shellUi } from "./ui-store"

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

const planAheadInput = z.strictObject({
	own: z
		.optional(z.boolean())
		.check(z.describe("true: what to ask their own agent, also where Buna has its assistant.")),
	loved: z
		.optional(z.array(z.string()).check(z.maxLength(3)))
		.check(z.describe("Dinners they loved, by name, for their own agent to go by.")),
})

/** The Plan's door to the agent (native PlusMenuPages.plan "Plan ahead", a stand-in there too):
 *  Ask opens with the ask typed in, for the person to send. Without Buna's assistant, a
 *  sheet has the words to send the person's own agent, or the way to connect one. Plan's own links run it by name. */
export const planAhead = defineAction({
	...navigation,
	input: planAheadInput,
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
			? {
					default: {
						run: (ctx, input) =>
							input.own
								? import("./plan-ahead").then((module) => module.openPlanAhead(ctx, input))
								: askHandler.run(ctx, { draft: PLAN_AHEAD_ASK }),
					},
				}
			: import("./plan-ahead").then((module) => ({ default: { run: module.openPlanAhead } })),
})
