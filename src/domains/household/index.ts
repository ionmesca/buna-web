/**
 * Household: members, preferences, instance owner, setup status.
 *
 * This file is the domain interface: other modules import only this file
 * (.dependency-cruiser.cjs), and it holds at most 12 exports (scripts/check-budgets.ts).
 * Owner: S10 (interface stub by P0.3). Words: CONTEXT.md.
 *
 * Interface stub by P0.3: the signatures are the contract other packages build against; the
 * bodies are placeholders and interface.test.ts holds the expected behaviour as test.fails.
 * The owner implements the bodies and drops `.fails`.
 */
export {
	type Household,
	type InstanceStatus,
	readHousehold,
	type SetupStatus,
	setupDone,
	useHousehold,
	useInstanceStatus,
	useSetupStatus,
} from "./data"
