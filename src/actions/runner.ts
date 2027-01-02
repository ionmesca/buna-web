// The runner: the one way anything in the app changes data (ADR 0005). Every caller (pointer,
// keyboard, palette, + tile, voice, tests, WebMCP) gets the same pipeline:
//   parse the input (untrusted) → available? → confirm dialog when the action says so → load the
//   handler → run it with a port that knows whether the write left → map the ending to copy and an
//   outcome → acknowledge → return plain JSON. It never throws.
// Outcomes: `not_sent` (nothing left; safe to try again), `rejected` (the backend said no; nothing
// changed), `unknown` (sent, answer lost). After `unknown`, only actions whose write is idempotent
// under the operation id are retried, once, with the same id; an abort is never retried, and a retry
// can only turn `unknown` into a success.

import { config, locales, safeParse } from "zod/mini"
import {
	type BackendClient,
	type Clock,
	ERROR_COPY,
	NotSentError,
	realClock,
	toUserFacingError,
	trackedPort,
} from "@/backend"
import type { ScreenContextReader } from "@/context/screen-context"
import { isChunkLoadError } from "@/lib/chunk-load"
import {
	type AckSink,
	acknowledgement,
	acknowledgesSuccess,
	PENDING_AFTER_MS,
	PENDING_COPY,
} from "./acknowledge"
import type { ActionDef, ActionHandler, ActionResult, ActionSource, Done, Outcome } from "./define"
import type { Registry } from "./registry"

export type { ActionResult, Outcome }

export interface ConfirmRequest {
	def: ActionDef
	input: Record<string, unknown>
	source: ActionSource
}

export interface RunnerDeps {
	registry: Registry
	client: BackendClient
	screen: ScreenContextReader
	/** The confirm dialog host. Without one, dialog actions never run. */
	confirm?: (request: ConfirmRequest) => Promise<boolean>
	acks?: AckSink
	chatMounted?: () => boolean
	clock?: Clock
	newOperationId?: () => string
	/** The router's navigate, for navigation actions. */
	navigate?: (to: string) => void
	/**
	 * The action's own code would not load because the app was updated under this tab (its old file
	 * names are gone). The host takes the run over (reloads into the new version and runs it there,
	 * or says Buna has been updated) and answers true; false leaves it to the usual failure copy.
	 */
	updated?: (run: UpdatedRun) => boolean
	/**
	 * Resolves once the screen shows live data. A screen drawn from the last open's remembered
	 * answers is paint-only (src/backend/memory.ts), so a write asked for meanwhile waits for it.
	 */
	live?: () => Promise<void>
}

/** A run whose handler could not load after a deploy, as the host needs it to run it again. */
export interface UpdatedRun {
	def: ActionDef
	input: Record<string, unknown>
	source: ActionSource
}

export interface RunOptions {
	source: ActionSource
	signal?: AbortSignal
	/** Reuse to retry the same intent; a new one is minted otherwise. */
	operationId?: string
	/**
	 * Where the run's outcome already shows. A run Chat shows (a card's Use, a receipt group's
	 * Undo) says nothing more on success while Chat is mounted, and one the screen shows (a step of
	 * something bigger, which goes on by itself) never does; any other run is acknowledged.
	 */
	shownIn?: "chat" | "screen"
	/** The screen shows a failure itself (a form's inline error): no failure toast as well, so the
	 *  same sentence never appears twice (POL F5). Success is acknowledged as usual. */
	failureShown?: "inline"
	/** Told when the run is under way: at once, or once the person has answered its question yes. */
	onStart?: () => void
}

export interface Runner {
	readonly registry: Registry
	run(name: string, input: unknown, options: RunOptions): Promise<ActionResult>
	/** Told of every action a person did that worked, and no agent's (src/app/visits.ts). */
	onDone?: (name: string, input: unknown) => void
}

type Ending = Done | { ok: false; code: string; message: string; outcome: Outcome }
type Base = { signal: AbortSignal; operationId: string; source: ActionSource }

const noop = () => {}
const refusal = (code: string, message: string, outcome: Outcome) =>
	({ ok: false, code, message, outcome }) as const
const CANCELLED = refusal("cancelled", "Nothing was sent.", "not_sent")
/** The host took over a run whose code was gone after a deploy; it says so itself. */
const APP_UPDATED = refusal(
	"app_updated",
	"Buna has been updated. Reload to open the latest version.",
	"not_sent",
)
const UNKNOWN = refusal("unknown_outcome", ERROR_COPY.unknown, "unknown")

// zod/mini (what the first load parses with) ships no messages of its own; these are the English ones
// the full zod sets on import, so a refusal reads the same whichever has loaded.
config(locales.en())

/** The first few validation problems, for the agent or test that sent the input. */
const describeIssues = (issues: ReadonlyArray<{ path: PropertyKey[]; message: string }>) =>
	issues
		.slice(0, 3)
		.map((i) => `${i.path.map(String).join(".") || "input"}: ${i.message.slice(0, 120)}`)
		.join("; ")

function abortion(signal: AbortSignal) {
	let stop = () => {}
	const aborted = new Promise<"aborted">((resolve) => {
		if (signal.aborted) return resolve("aborted")
		const onAbort = () => resolve("aborted")
		signal.addEventListener("abort", onAbort, { once: true })
		stop = () => signal.removeEventListener("abort", onAbort)
	})
	return { aborted, stop }
}

/** The person's answer to a confirm dialog; no host, or a host that fails, is a no. */
async function asked(confirm: RunnerDeps["confirm"], request: ConfirmRequest): Promise<boolean> {
	try {
		return confirm ? (await confirm(request)) === true : false
	} catch {
		return false
	}
}

/** One attempt: the handler, raced against the abort signal, with dispatch tracked. */
async function attempt(
	deps: RunnerDeps,
	handler: ActionHandler<Record<string, unknown>>,
	input: Record<string, unknown>,
	base: Base,
): Promise<Ending> {
	const backend = trackedPort(deps.client, base.signal)
	const { aborted, stop } = abortion(base.signal)
	try {
		const done = await Promise.race([
			handler.run(
				{ ...base, backend, screen: deps.screen, navigate: deps.navigate ?? noop },
				input,
			),
			aborted,
		])
		if (done === "aborted") return backend.dispatched ? UNKNOWN : CANCELLED
		if (done.ok) return done
		// A refusal from the handler itself, before any write left, changed nothing.
		return { ...done, outcome: backend.dispatched ? "rejected" : "not_sent" }
	} catch (error) {
		if (error instanceof NotSentError) return CANCELLED
		if (base.signal.aborted) return backend.dispatched ? UNKNOWN : CANCELLED
		if (!backend.dispatched) {
			globalThis.bunaTrouble?.("said", error)
			return refusal("server_error", ERROR_COPY.generic, "not_sent")
		}
		const { code, message, outcome, resource } = toUserFacingError(error)
		return { ...refusal(code, message, outcome), ...(resource ? { resource } : {}) }
	} finally {
		stop()
	}
}

/** The handler's code, asked for twice: the first failure may be a dropped connection. */
async function loadHandler(
	def: ActionDef,
): Promise<{ handler: ActionHandler<Record<string, unknown>> } | { error: unknown }> {
	try {
		return { handler: (await def.load()).default }
	} catch {
		try {
			return { handler: (await def.load()).default }
		} catch (error) {
			return { error }
		}
	}
}

async function execute(
	deps: RunnerDeps,
	def: ActionDef,
	raw: unknown,
	base: Base,
	/** Nothing counts as running while the question is still up. */
	started: () => void,
): Promise<Ending> {
	const parsed = safeParse(def.input, raw)
	if (!parsed.success)
		return refusal(
			"invalid_input",
			`Invalid input. ${describeIssues(parsed.error.issues)}`,
			"not_sent",
		)
	const input = parsed.data as Record<string, unknown>
	if (def.available && !def.available({ screen: deps.screen, input }))
		return refusal("unavailable", "That isn't available here.", "not_sent")
	if (base.signal.aborted) return CANCELLED
	if (def.confirm === "dialog") {
		const yes = await asked(deps.confirm, { def, input, source: base.source })
		if (!yes || base.signal.aborted) return CANCELLED
	}
	started()
	const loaded = await loadHandler(def)
	if ("error" in loaded) {
		const run = { def, input, source: base.source }
		if (isChunkLoadError(loaded.error) && deps.updated?.(run)) return APP_UPDATED
		globalThis.bunaTrouble?.("said", loaded.error)
		return refusal("load_failed", ERROR_COPY.generic, "not_sent")
	}
	const handler = loaded.handler
	if (deps.live && def.effect === "write") {
		const { aborted, stop } = abortion(base.signal)
		await Promise.race([deps.live(), aborted])
		stop()
	}
	// A first use waits for the handler's code (and a write, for a remembered screen to go live);
	// a run let go meanwhile never starts.
	if (base.signal.aborted) return CANCELLED
	const first = await attempt(deps, handler, input, base)
	const unknown = !first.ok && "outcome" in first && first.outcome === "unknown"
	if (!unknown || base.signal.aborted || def.idempotent === "none") return first
	// One retry under the same operation id. It can only turn "unknown" into a success: a refusal
	// now (a version conflict, say) may be the first attempt's own write, so it stays unknown.
	const retried = await attempt(deps, handler, input, base)
	return retried.ok ? retried : first
}

export function createRunner(deps: RunnerDeps): Runner {
	const clock = deps.clock ?? realClock
	const newOperationId = deps.newOperationId ?? (() => crypto.randomUUID())
	const runner: Runner = {
		registry: deps.registry,
		async run(name, raw, options) {
			const operationId = options.operationId ?? newOperationId()
			const signal = options.signal ?? new AbortController().signal
			const def = deps.registry.get(name)
			if (!def)
				return {
					...refusal("unknown_action", `No action is named ${name}.`, "not_sent"),
					operationId,
				}
			const alreadyShown = () =>
				options.shownIn === "screen" ||
				(options.shownIn === "chat" && (deps.chatMounted?.() ?? false))
			let pending = false
			let cancelPending = () => {}
			const started = () => {
				options.onStart?.()
				if (!acknowledgesSuccess(def, alreadyShown())) return
				cancelPending = clock.after(PENDING_AFTER_MS, () => {
					pending = true
					deps.acks?.show({ kind: "pending", operationId, message: PENDING_COPY })
				})
			}
			const base = { signal, operationId, source: options.source }
			const ending = await execute(deps, def, raw, base, started)
			cancelPending()
			const result: ActionResult = ending.ok
				? { ...ending, operationId }
				: { ...ending, operationId, outcome: "outcome" in ending ? ending.outcome : "rejected" }
			// Asked again at the answer: Chat may have closed meanwhile, and then nothing else says it.
			const ack = acknowledgement(def, result, {
				alreadyShown: alreadyShown(),
				// After a deploy the host says it (or reloads); a toast as well would say it twice.
				failureInline:
					options.failureShown === "inline" || (!result.ok && result.code === APP_UPDATED.code),
			})
			if (ack) deps.acks?.show(ack)
			else if (pending) deps.acks?.dismiss?.(operationId)
			if (result.ok && options.source !== "webmcp") runner.onDone?.(name, raw)
			return result
		},
	}
	return runner
}
