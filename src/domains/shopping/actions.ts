// Shopping's actions (metadata; handlers load on first use). toggle_shopping_item is the P0.3
// sample: the MCP tool's name and input, an optimistic check, natural idempotency (checking twice
// is checking once), and the operation id as the backend run id, so Undo works even after a retry.
import { defineAction } from "@/actions"
import { toggleShoppingItemInput } from "./inputs"

export const toggleShoppingItem = defineAction({
	name: "toggle_shopping_item",
	title: "Check off an item",
	description:
		"Use when the person has an item in the cart, or wants a checked item back on the list. Checking a line checks every row behind it.",
	phase: "shop",
	input: toggleShoppingItemInput,
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "natural",
	shortcut: { key: "x", scope: "row" },
	load: () => import("./handlers/toggle-shopping-item"),
})
