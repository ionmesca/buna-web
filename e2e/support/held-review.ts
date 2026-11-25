// A told import held at review on the LOCAL lane. Every finished import now saves itself (backend
// autoSaveFinishedImport, 11 Nov 2026), so a normal import passes review in a moment and the review
// editor has no stable way in. These specs test the editor itself, so only the jobs this page
// imports are shown to it as still waiting for review, at the Convex transport seam. Everything
// else, the import included, runs on the throwaway loopback backend.
import type { Page } from "@playwright/test"
import { LANES } from "./backend.ts"

type Row = Record<string, unknown> & { _id: string; status: string; createdAt?: number }
type Change = { type: string; queryId: number; udfPath?: string; value?: unknown }
type ClientMessage = {
	type?: string
	requestId?: number
	udfPath?: string
	modifications?: Change[]
}
type ServerMessage = {
	type?: string
	requestId?: number
	success?: boolean
	result?: unknown
	modifications?: Change[]
}

const SETTLED = new Set(["saved", "review"])

export async function holdImportsAtReview(page: Page) {
	// The jobs this page created, and the last row the list showed for each (null until it does).
	// Kept for the whole page, not one connection: a page.goto opens a new socket, and by then the
	// job has saved itself and the backend's list no longer has it.
	const held = new Map<string, Row | null>()
	await page.routeWebSocket(`${LANES.seeded.cloud.replace("http", "ws")}/**`, (socket) => {
		const server = socket.connectToServer()
		const listQueries = new Set<number>()
		const jobQueries = new Set<number>()
		const createRequests = new Set<number>()

		socket.onMessage((raw) => {
			const message = JSON.parse(String(raw)) as ClientMessage
			if (message.type === "Mutation" && message.udfPath === "importJobs:createJob")
				createRequests.add(message.requestId ?? -1)
			for (const change of message.modifications ?? []) {
				if (change.udfPath === "importJobs:getVisibleJobs") listQueries.add(change.queryId)
				if (change.udfPath === "importJobs:getJob") jobQueries.add(change.queryId)
				if (change.type === "Remove") {
					listQueries.delete(change.queryId)
					jobQueries.delete(change.queryId)
				}
			}
			server.send(raw)
		})

		server.onMessage((raw) => {
			const message = JSON.parse(String(raw)) as ServerMessage
			if (message.type === "MutationResponse" && createRequests.delete(message.requestId ?? -1)) {
				const jobId = (message.result as { jobId?: unknown } | null)?.jobId
				if (message.success && typeof jobId === "string") held.set(jobId, null)
			}
			for (const change of message.modifications ?? []) {
				if (change.type !== "QueryUpdated") continue
				if (listQueries.has(change.queryId) && Array.isArray(change.value))
					change.value = holdRows(change.value as Row[], held)
				if (jobQueries.has(change.queryId)) holdJob(change.value, held)
			}
			socket.send(JSON.stringify(message))
		})
	})
}

/** The list as it was, with each held job still there, waiting for review. */
function holdRows(rows: Row[], held: Map<string, Row | null>): Row[] {
	const shown = new Set(rows.map((row) => row._id))
	for (const row of rows) if (held.has(row._id)) held.set(row._id, { ...row })
	const out = rows.map((row) =>
		held.has(row._id) && SETTLED.has(row.status) ? { ...row, status: "review" } : row,
	)
	for (const [id, last] of held)
		if (last && !shown.has(id)) out.push({ ...last, status: "review", settledAt: undefined })
	return out.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0))
}

/** One held job, read as review: the extraction it saved from, and no recipe yet. */
function holdJob(value: unknown, held: Map<string, Row | null>) {
	const job = value as (Record<string, unknown> & { jobId?: string; status?: string }) | null
	if (!job?.jobId || !held.has(job.jobId) || job.status !== "saved") return
	job.status = "review"
	delete job.recipeId
	delete job.savedRecipeId
	delete job.settledAt
	const last = held.get(job.jobId)
	if (last && job.extractedData) held.set(job.jobId, { ...last, extractedData: job.extractedData })
}
