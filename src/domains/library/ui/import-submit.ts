// Submitting the import sheet, for the household it opened in: one link, many links (each its own
// import), the recipe told as text, or photos or a PDF (every file goes up first, then one import
// names them all). What the sheet has to explain comes back as a notice: of many links, the refused
// ones stay in the field to try again, and those whose answer was lost (they may be in) do not.
import { useEffect, useRef, useState } from "react"
import { useRunAction } from "@/actions"
import { type ImportFiles, useBackend } from "@/backend"
import { SEND_COPY, type StagedFile } from "../attachments"
import { splitIntake } from "../browse"
import type { ImportFilesTray } from "./import-files"
import type { OpenedHousehold } from "./opened-household"

export type ImportMode = "link" | "many" | "text" | "caption"

/** A link the backend did not take, and its own sentence why. */
export type RejectedLink = { url: string; reason: string }

export type ImportNotice =
	| { kind: "invalid" }
	| { kind: "exists"; recipeId: string }
	| { kind: "moved"; to: string }
	| { kind: "unfinished"; rejected: RejectedLink[]; unsure: string[] }
	/** No household to import to (Retry when the lookup failed), or told words the server refused. */
	| { kind: "household"; message: string; retry?: () => void }
	/** The household's imports for the month ran out, or its library is full: the backend's sentence,
	 *  the way to Plan, and in a paste of many, the links before it that didn't go through. */
	| {
			kind: "limit"
			limit: "imports" | "recipes"
			message: string
			rejected: RejectedLink[]
			unsure: string[]
	  }
	| { kind: "files"; message: string }

export interface ImportSubmitOptions {
	mode: ImportMode
	value: string
	setValue(next: string): void
	household: OpenedHousehold
	/** Caption mode: the post the caption belongs to. */
	sourceUrl?: string
	/**
	 * Link mode: photos or a PDF to send with (or instead of) the link. Import waits while a photo
	 * is still being prepared; files whose job's answer was lost are let go (never sent twice).
	 */
	tray?: Pick<ImportFilesTray, "items" | "waiting" | "clear">
	/** False once the sheet is closing: an upload in flight stops and makes no import. */
	open?: boolean
	onDone(): void
}

const INLINE = { failureShown: "inline" } as const

/** The notice for a plan's limit: which of the two an import ran into, in the server's words. */
const limitNotice = (
	refused: { resource?: string; message: string },
	left: { rejected: RejectedLink[]; unsure: string[] } = { rejected: [], unsure: [] },
): ImportNotice => ({
	kind: "limit",
	limit: refused.resource === "recipes.active" ? "recipes" : "imports",
	message: refused.message,
	...left,
})

type Sent = { ok: true; ids: string[] } | { ok: false; message: string }

/** Every file up, side by side, their ids in the pages' order. Half a recipe is not a recipe: the
 *  first trouble stops the rest and is the one told. */
async function sendFiles(
	route: ImportFiles | undefined,
	files: readonly StagedFile[],
	scope: { householdId: string; signal: AbortSignal },
): Promise<Sent> {
	if (!route) return { ok: false, message: SEND_COPY.unavailable }
	const together = new AbortController()
	if (scope.signal.aborted) together.abort()
	scope.signal.addEventListener("abort", () => together.abort(), { once: true })
	let trouble: string | undefined
	const sendOne = async ({ blob, contentType, name }: StagedFile) => {
		const file = { blob, contentType, ...(name ? { name } : {}) }
		const sent = await route.upload(file, { ...scope, signal: together.signal })
		if (sent.ok) return sent.sessionId
		trouble ??= sent.message ?? SEND_COPY[sent.trouble]
		together.abort()
		return ""
	}
	try {
		const ids = await Promise.all(files.map(sendOne))
		return trouble === undefined ? { ok: true, ids } : { ok: false, message: trouble }
	} finally {
		together.abort()
	}
}

type RunImport = ReturnType<typeof useRunAction>["run"]

/** The job may have started; sending the files again could read the same pages twice. */
const LOST =
	"Buna sent your files but couldn't confirm the import started. Check Imports in a moment before trying again."

/**
 * Files up, then the job that names them: done, a notice to show, "lost" (the job's answer never
 * came, so the files must not go again), or nothing (the action said, or the sheet closed).
 */
async function importFilesInto(
	householdId: string,
	field: string,
	files: readonly StagedFile[],
	via: { route: ImportFiles | undefined; run: RunImport; signal: AbortSignal },
): Promise<"done" | "lost" | ImportNotice | undefined> {
	// The link is optional beside files, but what is in the field has to be one.
	const url = splitIntake(field).links[0]
	if (field.trim() && !url) return { kind: "invalid" }
	const sent = await sendFiles(via.route, files, { householdId, signal: via.signal })
	// A sheet closed while its files went up makes no import.
	if (via.signal.aborted) return undefined
	if (!sent.ok) return { kind: "files", message: sent.message }
	const result = await via.run(
		{ householdId, attachmentSessionIds: sent.ids, ...(url ? { url } : {}) },
		INLINE,
	)
	if (!result.ok && result.code === "quota_exceeded") return limitNotice(result)
	if (!result.ok)
		return result.outcome === "unknown" ? "lost" : { kind: "files", message: result.message }
	const data = result.data as { outcome?: string; recipeId?: string } | undefined
	if (data?.outcome === "exists" && data.recipeId)
		return { kind: "exists", recipeId: data.recipeId }
	return "done"
}

/** Aborted when the sheet closes or goes: an upload in flight stops, and no job is made from it. */
function useClosed(open: boolean) {
	const closed = useRef(new AbortController())
	useEffect(() => {
		const controller = new AbortController()
		closed.current = controller
		return () => controller.abort()
	}, [])
	useEffect(() => {
		if (!open) closed.current.abort()
	}, [open])
	return closed
}

/** The files path: send them, then the job; `sending` until the answer, unless the sheet went. */
function useFilesSubmit(
	options: ImportSubmitOptions & { run: RunImport; setNotice(notice: ImportNotice): void },
) {
	const { value, tray, onDone, setNotice } = options
	const [sending, setSending] = useState(false)
	const { importFiles } = useBackend()
	const closed = useClosed(options.open ?? true)
	const submitFiles = async (householdId: string) => {
		setSending(true)
		const { signal } = closed.current
		const via = { route: importFiles, run: options.run, signal }
		const outcome = await importFilesInto(householdId, value, tray?.items ?? [], via).catch(
			() => ({ kind: "files", message: SEND_COPY.unavailable }) as const,
		)
		if (signal.aborted) return
		setSending(false)
		if (outcome === "done") return onDone()
		if (outcome === "lost") tray?.clear()
		if (outcome) setNotice(outcome === "lost" ? { kind: "files", message: LOST } : outcome)
	}
	return { submitFiles, sending }
}

export function useImportSubmit(options: ImportSubmitOptions) {
	const { mode, value, setValue, household, sourceUrl, onDone } = options
	const files = options.tray?.items ?? []
	const [notice, setNotice] = useState<ImportNotice | null>(null)
	// The sheet's own import, held to its household; agents use import_recipe (the current one).
	const importRecipe = useRunAction("import_into_household")
	const { submitFiles, sending } = useFilesSubmit({ ...options, run: importRecipe.run, setNotice })
	const intake = splitIntake(value)
	const told = mode === "text" || mode === "caption"
	const empty = told
		? !intake.text && intake.links.length === 0
		: !value.trim() && files.length === 0

	const submitLinks = async (householdId: string) => {
		if (intake.links.length === 0) return setNotice({ kind: "invalid" })
		const links = mode === "link" ? intake.links.slice(0, 1) : intake.links
		const rejected: RejectedLink[] = []
		const unsure: string[] = []
		for (const [index, url] of links.entries()) {
			// Every failure is said here, under the field, never again in a toast.
			const result = await importRecipe.run({ url, householdId }, INLINE)
			if (!result.ok && result.code === "quota_exceeded") {
				// No imports or no room left: what wasn't imported stays in the field for later.
				setValue([...rejected.map((link) => link.url), ...links.slice(index)].join("\n"))
				return setNotice(limitNotice(result, { rejected, unsure }))
			}
			if (!result.ok) {
				// Sent and unanswered may have landed: never offer it again as if it hadn't.
				if (result.outcome === "unknown") unsure.push(url)
				else rejected.push({ url, reason: result.message })
				continue
			}
			const data = result.data as { outcome?: string; recipeId?: string } | undefined
			if (mode === "link" && data?.outcome === "exists" && data.recipeId)
				return setNotice({ kind: "exists", recipeId: data.recipeId })
		}
		if (rejected.length === 0 && unsure.length === 0) return onDone()
		setValue(rejected.map((link) => link.url).join("\n"))
		setNotice({ kind: "unfinished", rejected, unsure })
	}

	const submit = async () => {
		// Nothing leaves before the household is known: an unscoped import would follow whichever
		// household is current at the moment it lands.
		const householdId = household.id
		if (empty || importRecipe.pending || sending || !householdId) return
		if (household.moved) return setNotice({ kind: "moved", to: household.moved.to })
		if (files.length > 0) return submitFiles(householdId)
		if (!told) return submitLinks(householdId)
		const result = await importRecipe.run(
			{
				preExtractedText: value.trim(),
				...(mode === "caption" && sourceUrl ? { url: sourceUrl } : {}),
				householdId,
			},
			INLINE,
		)
		if (result.ok) return onDone()
		if (result.code === "quota_exceeded") return setNotice(limitNotice(result))
		// The words stay in the field; the line under it says why they didn't go.
		setNotice({ kind: "household", message: result.message })
	}

	// No household could be fixed: say why (and offer Retry) rather than leave Import dead.
	const failed = household.failed
	return {
		notice: failed ? { kind: "household" as const, ...failed } : notice,
		clear: () => setNotice(null),
		submit,
		empty,
		intake,
		/** Import waits, disabled, until the sheet knows its household. */
		ready: household.id !== undefined,
		pending: importRecipe.pending || sending || (options.tray?.waiting ?? 0) > 0,
		/** What is staged is on its way: nothing can join or leave it. */
		sending: importRecipe.pending || sending,
	}
}
