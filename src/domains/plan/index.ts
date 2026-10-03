/**
 * Plan: the rolling horizon of meals, its rows, menus and feedback.
 *
 * This file is the domain interface: other modules import only this file
 * (.dependency-cruiser.cjs), and it holds at most 12 exports (scripts/check-budgets.ts).
 * Owner: S3. Words: CONTEXT.md.
 *
 * Interface stub by P0.3: the signatures are the contract other packages build against; the
 * bodies are placeholders and interface.test.ts holds the expected behaviour as test.fails.
 * The owner implements the bodies and drops `.fails`.
 */
import { saveCookFeedback, setSlotStatus } from "./actions"

/** Plan's actions, for the catalogue (src/app/catalog.ts). */
export const planActions = [setSlotStatus, saveCookFeedback] as const

/** A cook's verdict on one dish, as Done and the feedback control hold it. */
export interface CookFeedback {
	sentiment: "up" | "down" | "none"
	note?: string
}
