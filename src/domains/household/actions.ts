// Household actions (metadata; handlers load on first use). update_household is the MCP tool's
// name and does its job for the fields the web edits; the units preference has its own verb,
// because the backend gives it its own door (`households:setMeasurementSystem`).
import { defineAction } from "@/actions"
import { setMeasurementSystemInput, updateHouseholdInput } from "./inputs"

export const updateHousehold = defineAction({
	name: "update_household",
	title: "Change household preferences",
	description:
		"Use when the household's name, default servings or cooking time limits (weeknight, weekend) should change. Shared with everyone in the household. Food preferences and allergies belong in context documents.",
	phase: "orient",
	input: updateHouseholdInput,
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "none",
	load: () => import("./handlers/update-household"),
})

export const setMeasurementSystem = defineAction({
	name: "set_measurement_system",
	title: "Choose the household's units",
	description:
		"Use when the household wants amounts in metric or US units by default. Each device can still show other units for itself.",
	phase: "orient",
	input: setMeasurementSystemInput,
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "natural",
	load: () => import("./handlers/set-measurement-system"),
})
