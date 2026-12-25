// Chat's pure rules (no React, no backend): backend change and result payloads to the thread's
// model, and the per-run grouping that gives a turn one Undo. Ported from native AgentModels.swift
// (AgentChange, AgentChangeGroup, AgentStreamDecoder.decodeResult) and AgentDockState.swift
// (AgentChangeTarget.family). Contract: agent-result-card.md.

export type Family = "slot" | "shopping" | "pantry" | "recipe" | "memory" | "other"

export interface ReceiptItem {
	itemId?: string
	name: string
	displayName?: string
	amount?: number
	unit?: string
	imageUrl?: string
	checked?: boolean
}

/** One applied domain change (a `data-change` part, or an assistant row's `appliedActions[]`). */
export interface ChatChange {
	/** Stable across the live stream and the durable row: built from the change's own facts. */
	id: string
	/** The run that wrote it, the handle `undo_run` reverses. Empty when nothing names one. */
	runId: string
	kind: string
	operation?: string
	date?: string
	mealType?: string
	recipeTitle?: string
	status?: string
	slotId?: string
	dishId?: string
	summary?: string
	imageUrl?: string
	items: ReceiptItem[]
	/** The backend says this change has since been reversed (History rows carry it). */
	undone: boolean
}

type Raw = Record<string, unknown>
const str = (v: unknown) => (typeof v === "string" && v.trim().length > 0 ? v : undefined)
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined)
const isRaw = (v: unknown): v is Raw => typeof v === "object" && v !== null && !Array.isArray(v)

function receiptItems(value: unknown): ReceiptItem[] {
	if (!Array.isArray(value)) return []
	return value.flatMap((row) => {
		if (!isRaw(row)) return []
		const name = str(row.name)
		if (!name) return []
		const item: ReceiptItem = { name }
		const itemId = str(row.itemId)
		const displayName = str(row.displayName)
		const amount = num(row.amount)
		const unit = str(row.unit)
		const imageUrl = str(row.imageUrl) ?? str(row.imageURL)
		if (itemId) item.itemId = itemId
		if (displayName) item.displayName = displayName
		if (amount !== undefined) item.amount = amount
		if (unit) item.unit = unit
		if (imageUrl) item.imageUrl = imageUrl
		if (typeof row.checked === "boolean") item.checked = row.checked
		return [item]
	})
}

const OPTIONAL_FIELDS = [
	"operation",
	"date",
	"mealType",
	"recipeTitle",
	"status",
	"slotId",
	"dishId",
	"summary",
	"imageUrl",
] as const

/**
 * A change from the wire. The receipt's own run (`actionRunId` on the stream, `runId` on a row)
 * wins over the turn's: a memory write is announced by the background pass that made it, and Undo
 * must reverse the run that wrote the change. A change that names no run borrows `turnRunId`.
 */
export function changeFromWire(raw: Raw, turnRunId?: string): ChatChange {
	const runId = str(raw.actionRunId) ?? str(raw.runId) ?? turnRunId ?? ""
	const change: ChatChange = {
		id: "",
		runId,
		kind: typeof raw.kind === "string" ? raw.kind : "",
		items: receiptItems(raw.shoppingItems ?? raw.items),
		undone: raw.undone === true,
	}
	for (const field of OPTIONAL_FIELDS) {
		const value = str(raw[field])
		if (value) change[field] = value
	}
	const items = change.items.map((item) => item.itemId ?? item.name).join(",")
	change.id = [runId, change.kind, ...OPTIONAL_FIELDS.slice(0, 8).map((f) => change[f]), items]
		.map((part) => part ?? "")
		.join("|")
	return change
}

const lower = (value: string | undefined) => value?.trim().toLowerCase() ?? ""

/** A receipt for something already reversed: never carries an Undo of its own. */
export const isUndoReceipt = (change: ChatChange) => change.kind === "undo"
/** A change to what Buna remembers, either direction. */
export const isMemory = (change: ChatChange) =>
	change.kind === "memory_update" || change.operation === "memory_revert"
/** The backend applied nothing, or only part of it: never success wording. */
export const isFailed = (change: ChatChange) => lower(change.operation) === "failed"

/** The Buna surface a kind belongs to (native AgentChangeTarget.family). */
export function familyOfKind(kind: string): Family {
	const k = kind.toLowerCase()
	if (k.includes("memory") || k.includes("context")) return "memory"
	if (k.includes("pantry") || k.includes("staple")) return "pantry"
	if (k.includes("shopping") || k.includes("list") || k.includes("grocery")) return "shopping"
	if (k.includes("slot") || k.includes("plan") || k.includes("meal") || k.includes("calendar"))
		return "slot"
	if (k.includes("recipe")) return "recipe"
	return "other"
}

export const familyOf = (change: ChatChange): Family =>
	isMemory(change) ? "memory" : familyOfKind(change.kind)

/** The rows this change touched, as `lib/just-changed` names them (native ActiveAgentRun.keys): a
 *  meal by "<date>:<meal>", a grocery or pantry line by its id. Undoing and staples left off a list
 *  light nothing. */
export function changedKeys(change: ChatChange): string[] {
	if (isUndoReceipt(change) || isFailed(change) || lower(change.kind) === "shopping_pantry_skip")
		return []
	const family = familyOf(change)
	if (family === "slot")
		return change.date && change.mealType ? [`${change.date}:${lower(change.mealType)}`] : []
	if (family !== "shopping" && family !== "pantry") return []
	return change.items.flatMap((item) => item.itemId ?? [])
}

type Role = "primary" | "detail" | "background"

/** Visual weight: list syncs and pantry skips are consequences of another outcome, memory is quiet. */
function roleOf(change: ChatChange): Role {
	if (isMemory(change)) return "background"
	const kind = lower(change.kind)
	return kind === "shopping_sync" || kind === "shopping_pantry_skip" ? "detail" : "primary"
}

/** One run's cards, with at most one Undo for the whole group. */
export interface ChangeGroup {
	/** Empty when neither the changes nor the turn named a run: cards, and no Undo. */
	runId: string
	undoable: boolean
	changes: ChatChange[]
	primary: ChatChange[]
	detail: ChatChange[]
	background: ChatChange[]
	showsUndo: boolean
	undoLabel: "Undo this" | "Undo all" | "Undo this memory"
}

/** Nothing of it was applied, so there is nothing to take back. One that names rows changed them. */
const leftNothing = (change: ChatChange) =>
	isFailed(change) && !change.items.some((item) => item.itemId)

function finish(runId: string, undoable: boolean, changes: ChatChange[]): ChangeGroup {
	const explicit = changes.filter((c) => roleOf(c) === "primary")
	const details = changes.filter((c) => roleOf(c) === "detail")
	return {
		runId,
		undoable,
		changes,
		primary: explicit.length > 0 ? explicit : details,
		detail: explicit.length > 0 ? details : [],
		background: changes.filter((c) => roleOf(c) === "background"),
		showsUndo: undoable && runId !== "" && !changes.every(leftNothing),
		undoLabel: changes.every(isMemory)
			? "Undo this memory"
			: changes.length === 1
				? "Undo this"
				: "Undo all",
	}
}

/**
 * Splits a turn's changes into render groups, in arrival order, by (undoable, run). An undo receipt
 * sits in its own group so it never inherits a neighbour's Undo; a change with no run of its own
 * borrows the turn's.
 */
export function groupChanges(changes: readonly ChatChange[], turnRunId?: string): ChangeGroup[] {
	const groups: Array<{ runId: string; undoable: boolean; changes: ChatChange[] }> = []
	for (const change of changes) {
		const undoable = !isUndoReceipt(change)
		const runId = change.runId || turnRunId || ""
		const found = groups.findLast((g) => g.undoable === undoable && g.runId === runId)
		if (found) found.changes.push(change)
		else groups.push({ runId, undoable, changes: [change] })
	}
	return groups.map((g) => finish(g.runId, g.undoable, g.changes))
}

/** A typed card that is not necessarily a confirmed write: a recommendation, proposal or receipt. */
export interface ChatResult {
	id: string
	runId?: string
	kind: string
	state: "recommended" | "proposed" | "accepted" | "rejected" | "other"
	title: string
	subtitle?: string
	reason?: string
	imageUrl?: string
	recipeId?: string
	recipeSlug?: string
	appUrl?: string
	slotId?: string
	date?: string
	mealType?: string
	/** Present only when the backend supplied an accept action we know how to run. */
	accept?: { recommendationId: string; label: string }
}

function stateOf(raw: string): ChatResult["state"] {
	const state = lower(raw)
	if (state === "recommended") return "recommended"
	if (state === "suggested" || state === "proposed") return "proposed"
	if (state === "accepted" || state === "done") return "accepted"
	if (state === "rejected" || state === "dismissed") return "rejected"
	return "other"
}

/** The accept door, only when the card carries it: never an invented payload. */
function acceptOf(raw: Raw): ChatResult["accept"] {
	const allowed = Array.isArray(raw.allowedActions) ? raw.allowedActions : []
	if (!allowed.includes("accept") || !Array.isArray(raw.actions)) return undefined
	const action = raw.actions.find(
		(a): a is Raw => isRaw(a) && (a.id === "accept" || a.kind === "accept"),
	)
	if (action?.mutation !== "agent/proposals:acceptRecommendation") return undefined
	const recommendationId = isRaw(action.args) ? str(action.args.recommendationId) : undefined
	if (!recommendationId) return undefined
	return { recommendationId, label: str(action.label) ?? "Use" }
}

/** A result card from the wire (data-result, or an assistant row's `results[]`); null when unusable. */
export function resultFromWire(raw: Raw): ChatResult | null {
	const target = isRaw(raw.target) ? raw.target : undefined
	const recipe = isRaw(raw.recipe) ? raw.recipe : target
	const pick = (key: string) => str(raw[key]) ?? (recipe ? str(recipe[key]) : undefined)
	const title = str(raw.title) ?? str(raw.recipeTitle) ?? pick("title") ?? str(raw.summary)
	const id = str(raw.id) ?? str(raw.recommendationId) ?? str(raw.proposalId)
	const state = str(raw.state) ?? str(raw.status)
	if (!title || !id || !state) return null
	const recipeId = pick("recipeId")
	const recipeSlug = pick("recipeSlug")
	const declared = str(raw.kind) ?? str(raw.domainKind) ?? (target ? str(target.kind) : undefined)
	const result: ChatResult = {
		id,
		kind: declared ?? (recipeId || recipeSlug ? "recipe_recommendation" : ""),
		state: stateOf(state),
		title,
	}
	const optional = {
		runId: str(raw.runId),
		subtitle: str(raw.subtitle),
		reason: str(raw.reason),
		imageUrl: pick("imageUrl") ?? pick("imageURL"),
		recipeId,
		recipeSlug,
		appUrl: str(raw.appUrl),
		slotId: str(raw.slotId) ?? (target ? str(target.slotId) : undefined),
		date: str(raw.date),
		mealType: str(raw.mealType),
		accept: acceptOf(raw),
	}
	for (const [key, value] of Object.entries(optional))
		if (value !== undefined) Object.assign(result, { [key]: value })
	return result
}

/** Results and changes from one durable assistant row. */
export function cardsOf(row: {
	results?: readonly Raw[]
	appliedActions?: readonly Raw[]
	runId?: string
}) {
	return {
		results: (row.results ?? []).flatMap((raw) => resultFromWire(raw) ?? []),
		changes: (row.appliedActions ?? []).map((raw) => changeFromWire(raw, row.runId)),
	}
}
