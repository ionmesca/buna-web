/**
 * Household: the signed-in person's current household and its preferences, this install's
 * instance status (claimed, edition, instance owner) and the instance owner's setup status.
 *
 * This file is the domain interface: other modules import only this file
 * (.dependency-cruiser.cjs), and it holds at most 12 exports (scripts/check-budgets.ts).
 * Owner: S10. Words: CONTEXT.md.
 */
import { setMeasurementSystem, updateHousehold } from "./actions"

export {
	type Household,
	type InstanceStatus,
	readHousehold,
	type SetupStatus,
	useHousehold,
	useInstanceStatus,
	useSetupStatus,
} from "./data"
export { setupDone } from "./rules"

/** The household's preference writes, for the catalogue (src/app/catalog.ts). */
export const householdActions = [updateHousehold, setMeasurementSystem] as const
