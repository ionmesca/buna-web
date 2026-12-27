// The WebMCP bridge (ADR 0005): in a browser that has WebMCP, Buna's page offers its actions and a
// few reads as tools, so an agent working in the person's own signed-in browser calls them instead of
// hunting for buttons. No key and no second sign-in: a tool does what this page may do, as the person
// signed in here, and is taken back when they sign out. Every action goes through the one runner, so
// the page shows it as it shows a click.
// main.tsx loads this file only when the browser has WebMCP; there is no polyfill.
import type { Runner } from "@/actions"
import { type ModelContextTool, toModelContextTools } from "@/actions/to-model-context-tool"
import type { BackendRuntime } from "@/backend"
import { agentReads } from "./webmcp-reads"

interface ModelContext {
	registerTool(tool: object, options: { signal: AbortSignal }): unknown
}

/**
 * The actions an agent gets. Left out on purpose: whatever moves the person to another page (an agent's
 * result never does), writing or editing a recipe (the editor saves whole rows, with timers and links
 * the reads do not carry, so a round trip would drop them), one screen's own business (forms, setup,
 * shortcuts) and Buna's own assistant. Signing in, people, keys and the account are `agent: false` and
 * never offered, whatever this list says.
 */
export const OFFERED_ACTIONS: ReadonlySet<string> = new Set([
	// Plan
	"replace_slot",
	"move_calendar_slots",
	"remove_slot",
	"set_slot_status",
	"swap_slot_alternative",
	"save_cook_feedback",
	// Shopping and Pantry
	"add_shopping_item",
	"toggle_shopping_item",
	"check_shopping_items",
	"delete_shopping_item",
	"remove_shopping_items",
	"clear_checked_shopping_items",
	"add_missing_to_list",
	"add_pantry_items",
	"update_pantry_item",
	"remove_pantry_item",
	"pantry_out",
	// Recipes
	"import_recipe",
	"delete_recipe",
	"restore_recipe",
	"add_cook_log",
	"create_collection",
	"rename_collection",
	"delete_collection",
	"restore_collection",
	"file_recipes",
	"unfile_recipes",
	// Undo
	"undo_run",
])

type Source = Pick<BackendRuntime, "client" | "clock">

/** Every tool the page offers while someone is signed in. */
export function pageTools(runner: Runner, { client, clock }: Source): ModelContextTool[] {
	const reads = agentReads.map(
		({ name, title, description, inputSchema, untrusted, run }): ModelContextTool => ({
			name,
			title,
			description,
			inputSchema,
			annotations: {
				readOnlyHint: true,
				consequentialHint: false,
				untrustedContentHint: untrusted,
			},
			execute: async (input, options) =>
				(await run(client, input, clock, options?.signal)) as never,
		}),
	)
	const actions = toModelContextTools(runner.registry, runner).filter((tool) =>
		OFFERED_ACTIONS.has(tool.name),
	)
	return [...reads, ...actions]
}

/** Offers the tools while someone is signed in; returns a function that takes them all back. */
export function offerPageTools(
	modelContext: ModelContext,
	runner: Runner,
	runtime: Pick<BackendRuntime, "client" | "clock" | "auth">,
): () => void {
	let offer: AbortController | undefined
	const sync = () => {
		const signedIn = runtime.auth.getSnapshot().status === "signedIn"
		if (signedIn === Boolean(offer)) return
		if (!signedIn) {
			offer?.abort()
			offer = undefined
			return
		}
		offer = new AbortController()
		const { signal } = offer
		for (const tool of pageTools(runner, runtime)) {
			// One tool the browser refuses must not cost the others.
			Promise.resolve()
				.then(() => modelContext.registerTool(tool, { signal }))
				.catch((error: unknown) => {
					if (!signal.aborted) console.warn(`WebMCP: ${tool.name} was not registered`, error)
				})
		}
	}
	const stop = runtime.auth.subscribe(sync)
	sync()
	return () => {
		stop()
		offer?.abort()
		offer = undefined
	}
}
