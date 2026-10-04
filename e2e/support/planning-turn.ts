import { expect, type TestInfo } from "@playwright/test"
import type { Session } from "./backend.ts"

export type PlanningSession = Pick<Session, "query" | "mutation">

type PlanningCleanup = { message: string; timeoutMs?: number }
type Message = { role: string; content: string; runId?: string; executionState?: string }

export async function cleanupPlanningTurn(session: PlanningSession, options: PlanningCleanup) {
	let turn: Message | undefined
	const readTurn = async () => {
		const thread = await session.query<{ messages: Message[] }>("agent/chat:listMessages")
		return thread.messages.find((row) => row.role === "user" && row.content === options.message)
	}
	const errors: unknown[] = []
	try {
		await expect
			.poll(
				async () => {
					turn = await readTurn()
					return turn?.executionState ?? "not_admitted"
				},
				{ timeout: options.timeoutMs ?? 15_000 },
			)
			.toMatch(/^(settled|failed)$/)
	} catch (error) {
		errors.push(error)
	}
	// Attempt this run's Undo even after a settlement timeout or query rejection. Late writes
	// can only reach this journey's reserved lunch, never a seed that another spec relies on.
	try {
		await expect
			.poll(
				async () => {
					turn ??= await readTurn()
					expect(turn?.runId).toBeDefined()
					const undo = await session.mutation<{ ok?: boolean; error?: { code?: string } }>(
						"changeLog:undoRunPublic",
						{ runId: turn?.runId },
					)
					if (undo.ok === false && undo.error?.code !== "nothing_to_undo")
						throw new Error(`Planning Undo refused: ${undo.error?.code ?? "unknown"}`)
					return true
				},
				{ timeout: options.timeoutMs ?? 15_000 },
			)
			.toBe(true)
	} catch (error) {
		errors.push(error)
	}
	if (errors.length === 1) throw errors[0]
	if (errors.length > 1) throw new AggregateError(errors, "Planning cleanup failed")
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
