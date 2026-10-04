import { expect, type TestInfo } from "@playwright/test"
import type { Session } from "./backend.ts"

export type PlanningSession = Pick<Session, "query" | "mutation">

type PlanningCleanup = {
	message: string
	date: string
	recover(): Promise<PlanningSession>
	invalidate?(): void
	timeoutMs?: number
}

type Message = { role: string; content: string; runId?: string; executionState?: string }

async function verifySuggestion(session: PlanningSession, date: string) {
	const calendar = await session.query<{ slots: unknown[] }>("mealSlots:listUpcomingCalendar", {
		from: date,
		to: date,
	})
	expect(calendar.slots).toContainEqual(
		expect.objectContaining({
			date,
			mealType: "dinner",
			status: "proposed",
			recipe: expect.objectContaining({ title: "Miso glazed salmon" }),
		}),
	)
}

export async function cleanupPlanningTurn(session: PlanningSession, options: PlanningCleanup) {
	try {
		let turn: Message | undefined
		await expect
			.poll(
				async () => {
					const thread = await session.query<{ messages: Message[] }>("agent/chat:listMessages")
					turn = thread.messages.find(
						(row) => row.role === "user" && row.content === options.message,
					)
					return turn?.executionState ?? "not_admitted"
				},
				{ timeout: options.timeoutMs ?? 15_000 },
			)
			.toMatch(/^(settled|failed)$/)
		// A failed lease can leave an older worker alive, so only settlement permits ordinary Undo.
		if (turn?.executionState === "failed") throw new Error("Planning turn failed before cleanup")
		expect(turn?.runId).toBeDefined()
		await expect
			.poll(
				async () => {
					const undo = await session.mutation<{ ok?: boolean; error?: { code?: string } }>(
						"changeLog:undoRunPublic",
						{ runId: turn?.runId },
					)
					if (undo.ok === false && undo.error?.code !== "nothing_to_undo")
						throw new Error(`Planning Undo refused: ${undo.error?.code ?? "unknown"}`)
					await verifySuggestion(session, options.date)
					return true
				},
				{ timeout: options.timeoutMs ?? 15_000 },
			)
			.toBe(true)
	} catch (cleanupError) {
		// A timeout or rejected query must not leave a running writer in the shared lane.
		try {
			await verifySuggestion(await options.recover(), options.date)
		} catch (recoveryError) {
			options.invalidate?.()
			throw new AggregateError(
				[cleanupError, recoveryError],
				"Planning cleanup and seed recovery failed",
			)
		}
		// Recovery restores the lane, but this test must still report its cleanup failure.
		throw cleanupError
	}
}

/** Playwright retains the body's original error; a teardown failure is attached alongside it. */
export async function reportPlanningCleanupFailure(
	error: unknown,
	info: Pick<TestInfo, "errors" | "attach">,
) {
	if (info.errors.length === 0) throw error
	const errors = error instanceof AggregateError ? [error, ...error.errors] : [error]
	const body = errors
		.map((item) => (item instanceof Error ? (item.stack ?? item.message) : String(item)))
		.join("\n\n")
	try {
		await info.attach("planning-cleanup-failure", { body, contentType: "text/plain" })
	} catch {
		console.error("Planning cleanup failed and its report could not be attached")
	}
}
