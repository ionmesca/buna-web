// Household actions (metadata; handlers load on first use). update_household is the MCP tool's
// name and does its job for the fields the web edits; the units preference has its own verb,
// because the backend gives it its own door (`households:setMeasurementSystem`).
import { defineAction } from "@/actions"
import {
	hideSetupCardInput,
	setMeasurementSystemInput,
	skipEmailSetupInput,
	updateHouseholdInput,
} from "./inputs"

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

/** Device-only (no backend): see device.ts. Owners of a self-hosted Buna only see these rows. */
const deviceChoice = {
	phase: "orient",
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "natural",
} as const

export const skipEmailSetup = defineAction({
	...deviceChoice,
	name: "skip_email_setup",
	title: "Skip email setup",
	description:
		"Use when the owner of a self-hosted Buna does not want to set up email now. Invites stay links they share themselves. This device only.",
	input: skipEmailSetupInput,
	load: () => import("./handlers/device-choices").then((m) => ({ default: m.skipEmail })),
})

export const hideSetupCard = defineAction({
	...deviceChoice,
	name: "hide_setup_card",
	title: "Hide the setup card",
	description:
		"Use when the owner wants the 'Set up this Buna' card off the Plan page (it stays in Settings, under This Buna). This device only.",
	input: hideSetupCardInput,
	load: () => import("./handlers/device-choices").then((m) => ({ default: m.hideCard })),
})
