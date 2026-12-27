// What an action is (ADR 0005, plan 1.8): metadata the whole app can read up front (name, title,
// description, phase, input schema, effect, risk, confirm policy, idempotency, shortcut, + tile)
// plus a handler loaded on first use, so the catalogue never pulls a room's code into the first
// chunk. Names reuse the backend's MCP tool names when the job matches (src/app/catalog.test.ts
// holds them to it). The handler gets an ActionContext and returns a Done; the runner turns that
// into the ActionResult every caller sees.
import { toJSONSchema, type z } from "zod/mini"
import { type BackendPort, readWriteResult } from "@/backend"
import type { Json, Phase, ScreenContextReader } from "@/context/screen-context"

export type { Json, Phase }

export type ActionSource = "pointer" | "keyboard" | "palette" | "plus" | "voice" | "test" | "webmcp"

export type Risk = "read" | "benign-write" | "consequential-write" | "destructive-write"

/** Strict Zod objects only: an agent's stray field is an error, never silently dropped. */
export type ActionInput = z.core.$ZodObject<z.core.$ZodShape, z.core.$strict>

export interface ActionContext {
	/** Aborting before the write leaves gives `not_sent`; after, `unknown` (never "cancelled"). */
	signal: AbortSignal
	/** One per intent, reused on retry. Pass it where the backend takes an idempotency key or run id. */
	operationId: string
	source: ActionSource
	backend: BackendPort
	screen: ScreenContextReader
	/**
	 * Client-side navigation to a same-origin path (`/plan?meal=…`). Only `effect: "navigate"`
	 * actions call it; a write never moves the person, whoever ran it.
	 */
	navigate(to: string): void
}

/** What a handler reports. The runner adds the operation id and the outcome. */
export type Done =
	| { ok: true; summary: string; data?: Json; runId?: string }
	| { ok: false; code: string; message: string }

/** How a failed run ended: nothing left, the backend refused, or the answer was lost after sending. */
export type Outcome = "not_sent" | "rejected" | "unknown"

/** What every caller of the runner gets back: plain JSON, never a thrown error. */
export type ActionResult =
	| { ok: true; summary: string; data?: Json; runId?: string; operationId: string }
	| { ok: false; code: string; message: string; operationId: string; outcome: Outcome }

export interface ActionHandler<I> {
	run(ctx: ActionContext, input: I): Promise<Done>
}

export interface Shortcut {
	/** One key as KeyboardEvent.key reports it ("c", "?", "Enter"); "mod+k" for ⌘K / Ctrl+K. */
	key: string
	scope: "global" | "row" | "cook"
}

export interface PlusTile {
	room: "plan" | "shopping" | "library" | "recipe"
	order: number
	/** A design-system icon name; the shell renders it with <Icon>. */
	icon: string
	label: string
	gate?: "ai" | "photo" | "voice"
}

export interface ActionDef<S extends ActionInput = ActionInput> {
	/** /^[a-z][a-z0-9_]{0,29}$/; the MCP tool name when the job matches, else verb_noun. */
	name: string
	/** Sentence case, no terminal period, no em dash. */
	title: string
	/** Starts "Use when"; at most 500 characters. Written for a person and an agent alike. */
	description: string
	phase: Phase
	input: S
	effect: "navigate" | "read" | "write"
	risk: Risk
	/** Owned by the action; no input or source can skip it. */
	confirm: "none" | "undo" | "dialog"
	/**
	 * Whether repeating the write is safe: "key" when the handler passes the operation id as the
	 * backend's idempotency key, "natural" when the write sets state (checking twice is checking once).
	 * Only these two are retried after a lost answer.
	 */
	idempotent: "key" | "natural" | "none"
	/** false keeps it from browser agents (claim, sign-in and out, tokens, keys, account deletion). */
	agent?: false
	/** false keeps it out of the command palette: a screen runs it, and as a command it says nothing. */
	palette?: false
	/** The result carries imported text or chat content. */
	untrusted?: true
	available?: (ctx: { screen: ScreenContextReader }) => boolean
	shortcut?: Shortcut
	/** Its door in the + sheet: one room's, or one per room when it is a door in several. */
	plusTile?: PlusTile | readonly PlusTile[]
	load(): Promise<{ default: ActionHandler<z.output<S>> }>
}

/** Every + door an action declares, one per room. */
export function plusTilesOf(def: Pick<ActionDef, "plusTile">): readonly PlusTile[] {
	if (!def.plusTile) return []
	return "room" in def.plusTile ? [def.plusTile] : def.plusTile
}

/** The action's + door in this room, if it is one there. */
export function plusTileIn(
	def: Pick<ActionDef, "plusTile">,
	room: PlusTile["room"],
): PlusTile | undefined {
	return plusTilesOf(def).find((tile) => tile.room === room)
}

export const ACTION_NAME = /^[a-z][a-z0-9_]{0,29}$/

/** Declares an action. Returns it unchanged, typed; src/app/catalog.test.ts checks every field. */
export function defineAction<S extends ActionInput>(def: ActionDef<S>): ActionDef<S> {
	if (!ACTION_NAME.test(def.name)) throw new Error(`Action name "${def.name}" is not verb_noun`)
	return def
}

/** The action's input as JSON Schema (draft 2020-12), as an agent or a later WebMCP tool sees it. */
export function inputSchemaOf(def: Pick<ActionDef, "input">): Record<string, unknown> {
	const { $schema: _dialect, ...schema } = toJSONSchema(def.input, {
		target: "draft-2020-12",
		io: "input",
	})
	return schema
}

/** Reads a backend write's answer into a Done: in-band refusals become failures with copy. */
export function fromWrite(raw: unknown, summary: string): Done {
	const result = readWriteResult(raw)
	if (!result.ok) return result
	return result.runId ? { ok: true, summary, runId: result.runId } : { ok: true, summary }
}
