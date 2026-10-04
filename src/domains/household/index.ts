/**
 * Household: the signed-in person's current household and its preferences, this install's
 * instance status (claimed, edition, instance owner) and the instance owner's setup status.
 *
 * This file is the domain interface: other modules import only this file
 * (.dependency-cruiser.cjs), and it holds at most 12 exports (scripts/check-budgets.ts).
 * Owner: S10. Words: CONTEXT.md.
 */
import { hideSetupCard, setMeasurementSystem, skipEmailSetup, updateHousehold } from "./actions"

export {
	type Household,
	type InstanceStatus,
	readHousehold,
	type SetupStatus,
	useHousehold,
	useInstanceStatus,
	useSetupStatus,
} from "./data"
export { type SetupProgress, useSetupProgress } from "./progress"
export { SetupCard } from "./ui/SetupCard"
export { SetupPill } from "./ui/SetupPill"

/** The household's preference writes and the owner's setup choices, for the catalogue. */
export const householdActions = [
	updateHousehold,
	setMeasurementSystem,
	skipEmailSetup,
	hideSetupCard,
] as const
