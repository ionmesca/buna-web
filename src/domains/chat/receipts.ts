// How a change reads on a receipt card (pure; native AgentReceiptPresentation.swift). The title is
// the human result, never a backend slug; the subtitle names the room; the status mark says
// applied, needs attention, undone, reversed or restored. Copy follows native word for word.
import type { IconName } from "@/design-system/icons/Icon"
import {
	type ChatChange,
	type Family,
	familyOf,
	isFailed,
	isMemory,
	isUndoReceipt,
	type ReceiptItem,
} from "./rules"

type Operation = "add" | "swap" | "clear" | "remove" | "archive" | "failed" | "update"

export type ReceiptStatus = "applied" | "attention" | "undone" | "reversed" | "restored"

export interface Receipt {
	title: string
	subtitle: string
	/** The leading square's glyph when there is no photo. */
	glyph: IconName
	imageUrl?: string
	status: ReceiptStatus
	statusLabel: string
	family: Family
}

const OPERATION_WORDS: Record<string, Operation> = {
	add: "add",
	plan: "add",
	swap: "swap",
	clear: "clear",
	remove: "remove",
	delete: "remove",
	archive: "archive",
	skip: "archive",
	failed: "failed",
	update: "update",
	status: "update",
}

const KIND_OPERATIONS: Array<[Operation, string[]]> = [
	["add", ["plan_slot", "add_shopping_items", "add_pantry_items"]],
	["swap", ["swap_slot"]],
	[
		"clear",
		["clear_meals", "clear_plan", "clear_shopping_items", "clear_shopping_list", "clear_pantry"],
	],
	[
		"remove",
		[
			"remove_meal",
			"remove_slot",
			"remove_shopping_items",
			"delete_shopping_items",
			"remove_pantry_items",
		],
	],
	["archive", ["archive_meal", "archive_recipe", "archive_shopping_items", "skip_meal"]],
]

function operationOf(change: ChatChange): Operation {
	const named = OPERATION_WORDS[change.operation?.trim().toLowerCase() ?? ""]
	if (named) return named
	const kind = change.kind.toLowerCase()
	return KIND_OPERATIONS.find(([, kinds]) => kinds.includes(kind))?.[0] ?? "update"
}

/** A dish that now stands on an evening: shown as one, not told. */
export const isDishPlanned = (change: ChatChange): boolean =>
	!isUndoReceipt(change) &&
	familyOf(change) === "slot" &&
	["add", "swap", "update"].includes(operationOf(change)) &&
	Boolean(change.recipeTitle && change.date)

const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/** "a lemon" → "Lemon": the item's name as a title. */
export function itemTitle(item: ReceiptItem): string {
	const raw = (item.displayName ?? item.name).trim()
	const words = raw.split(/\s+/)
	const head = words[0]?.toLowerCase()
	const rest =
		head && ["a", "an", "the"].includes(head) && words.length > 1 ? words.slice(1).join(" ") : raw
	return rest ? capitalise(rest) : raw
}

function amountLabel(item: ReceiptItem): string | undefined {
	if (item.amount === undefined) return undefined
	const amount = String(item.amount)
	return item.unit ? `${amount} ${item.unit}` : amount
}

function itemNames(items: readonly ReceiptItem[]): string {
	const titles = items.map(itemTitle)
	if (titles.length <= 2) return titles.join(" and ")
	return `${titles[0]}, ${titles[1]} + ${titles.length - 2} more`
}

/** The backend's summary, unless it is a slug or a machine sentence. */
function cleanSummary(summary: string | undefined, fallback: string): string {
	const text = summary?.trim()
	if (!text) return fallback
	const lowered = text.toLowerCase()
	if (lowered.includes("_") || lowered.startsWith("clear meals ")) return fallback
	return capitalise(text)
}

const FALLBACK_TITLE: Record<Family, string> = {
	slot: "Updated plan",
	shopping: "Updated list",
	pantry: "Updated pantry",
	recipe: "Updated recipe",
	memory: "Memory updated",
	other: "Updated Buna",
}

const PLACED_TITLE: Partial<Record<`${Family}:${Operation}`, string>> = {
	"slot:clear": "Cleared plan",
	"slot:remove": "Removed from plan",
	"slot:archive": "Archived from plan",
	"shopping:clear": "Cleared list",
	"shopping:remove": "Removed from list",
	"shopping:archive": "Archived list items",
	"pantry:clear": "Cleared pantry",
	"pantry:remove": "Removed from pantry",
	"recipe:archive": "Archived recipe",
}

function title(change: ChatChange, family: Family, op: Operation, undone: boolean): string {
	if (undone) return "Undone"
	if (family === "memory") return isUndoReceipt(change) ? "Memory restored" : "Memory updated"
	if (op === "failed")
		return family === "shopping"
			? "Shopping needs attention"
			: family === "pantry"
				? "Pantry needs attention"
				: "Change needs attention"
	if (family === "shopping" && change.kind === "add_shopping_items") {
		const [only] = change.items
		if (change.items.length === 1 && only) return itemTitle(only)
		if (change.items.length > 1) return `Added ${change.items.length} items`
		return cleanSummary(change.summary, "Updated list")
	}
	if (family === "shopping" && change.kind === "update_shopping_items" && change.items.length > 0)
		return itemNames(change.items)
	const placed = PLACED_TITLE[`${family}:${op}`]
	if (placed) return placed
	return change.recipeTitle ?? cleanSummary(change.summary, FALLBACK_TITLE[family])
}

/** "Memory updated: people, household" → "People, household". */
function memoryDetail(change: ChatChange): string {
	const fallback = "Notes about your household"
	if (isUndoReceipt(change)) return fallback
	const summary = change.summary?.trim() ?? ""
	const at = summary.indexOf(": ")
	const detail = at >= 0 ? summary.slice(at + 2).trim() : ""
	return detail ? capitalise(detail) : fallback
}

const ROOM: Partial<Record<Family, string>> = {
	slot: "Plan",
	shopping: "Shopping",
	pantry: "Pantry",
	recipe: "Library",
}

const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

/** "2026-06-26" → "Fri" (the date is a local calendar day, so no time zone applies). */
export function shortDay(iso: string): string {
	const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/)
	if (!match) return iso
	const day = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])))
	return WEEKDAY[day.getUTCDay()] ?? iso
}

function verb(change: ChatChange): string {
	if (change.kind === "plan_slot") return change.status === "accepted" ? "Added" : "Suggested"
	if (change.kind === "swap_slot") return "Swapped"
	if (change.kind === "add_shopping_items") return "Added to list"
	return "Updated"
}

function shoppingSubtitle(change: ChatChange): string | undefined {
	if (change.kind === "add_shopping_items") {
		const [only] = change.items
		if (change.items.length === 1 && only) {
			const amount = amountLabel(only)
			return amount ? `Shopping · ${amount}` : "Shopping"
		}
		const names = change.items.slice(0, 2).map(itemTitle).join(", ")
		return names ? `Shopping · ${names}` : "Shopping"
	}
	if (change.kind === "update_shopping_items" && change.items.length > 0) {
		const bought = change.items.filter((item) => item.checked === true).length
		const needed = change.items.filter((item) => item.checked === false).length
		if (bought === change.items.length) return "Shopping · Bought"
		if (needed === change.items.length) return "Shopping · Still needed"
		if (bought > 0 || needed > 0) return `Shopping · ${bought} bought, ${needed} still needed`
		return "Shopping"
	}
	return undefined
}

function subtitle(change: ChatChange, family: Family, op: Operation, undone: boolean): string {
	if (undone) return "Reverted"
	if (family === "memory") return memoryDetail(change)
	if (op === "failed") return cleanSummary(change.summary, "Couldn't apply some changes")
	if (family === "shopping") {
		const shopping = shoppingSubtitle(change)
		if (shopping) return shopping
	}
	const parts: string[] = []
	const room = ROOM[family]
	if (room) parts.push(room)
	if (change.mealType && change.date && (op === "update" || op === "add"))
		parts.push(`${capitalise(change.mealType)} ${shortDay(change.date)}`)
	if (parts.length === 0) parts.push(verb(change))
	return parts.join(" · ")
}

function glyph(family: Family, op: Operation): IconName {
	const removal = op === "clear" || op === "remove" || op === "archive"
	switch (family) {
		case "memory":
			return "note"
		case "slot":
			return removal ? "minus" : op === "swap" ? "swap" : "plan"
		case "shopping":
			return removal ? "minus" : "shopping"
		case "pantry":
			return "archive"
		case "recipe":
			return "recipe"
		default:
			return "sparkles"
	}
}

function status(change: ChatChange, family: Family, undone: boolean): [ReceiptStatus, string] {
	if (undone) return ["undone", "Undone"]
	if (isUndoReceipt(change))
		return family === "memory" ? ["restored", "Restored"] : ["reversed", "Reversed"]
	if (isFailed(change)) return ["attention", "Needs attention"]
	return ["applied", "Applied"]
}

/** The one line a room's ReceiptStrip carries once the receipt is opened (native chipSummary). */
export function chipSummary(change: ChatChange, undone = change.undone === true): string {
	const family = familyOf(change)
	const op = operationOf(change)
	const heading = title(change, family, op, undone)
	if (undone || op === "failed") return heading
	const { items } = change
	if (family === "shopping" && change.kind === "add_shopping_items") {
		const [only] = items
		if (items.length === 1 && only) return `Added ${itemTitle(only)}`
		if (items.length > 1) return `Added ${items.length} items`
	}
	if (family === "shopping" && change.kind === "update_shopping_items" && items.length > 0) {
		const names = itemNames(items)
		if (items.every((item) => item.checked === true)) return `Bought ${names}`
		if (items.every((item) => item.checked === false)) return `Still needed · ${names}`
		return names
	}
	if (family === "slot" && (op === "add" || op === "update" || op === "swap")) {
		const day = change.date ? shortDay(change.date) : ""
		const prefix = [day, change.mealType?.toLowerCase() ?? ""].filter(Boolean).join(" ")
		return prefix ? `${prefix} · ${heading}` : heading
	}
	return heading
}

/** How one change reads on its card. `undone` is the run's state (the backend's flag, or this page's Undo). */
export function receiptOf(change: ChatChange, undone = change.undone === true): Receipt {
	const family = familyOf(change)
	const op = operationOf(change)
	const [statusKind, statusLabel] = status(change, family, undone)
	const receipt: Receipt = {
		title: title(change, family, op, undone),
		subtitle: subtitle(change, family, op, undone),
		glyph: glyph(family, op),
		status: statusKind,
		statusLabel,
		family,
	}
	const image = isMemory(change) ? undefined : (change.imageUrl ?? change.items[0]?.imageUrl)
	if (image) receipt.imageUrl = image
	return receipt
}
