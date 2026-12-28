// Submitting Add a recipe, for the household it opened in: one link, many links (each its own
// import), the recipe told as text, or photos or a PDF (every file goes up first, then one import
// names them all). What the panel has to explain comes back as a notice: of many links, the refused
// ones stay in the field to try again, and those whose answer was lost (they may be in) do not. Only what
// was sent leaves the field: the next link may be in it before the answer to the first.
import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import { useRunAction } from "@/actions"
import { type ImportFiles, useBackend } from "@/backend"
import { SEND_COPY, type StagedFile } from "../attachments"
import { splitIntake } from "../browse"
import type { ImportNotice, RejectedLink } from "./ImportNotice"
import type { ImportFilesTray } from "./import-files"
import { type HeldForm, holdForm } from "./kept-form"
import type { OpenedHousehold } from "./opened-household"

export type ImportMode = "link" | "text" | "caption"

export interface ImportSubmitOptions {
	mode: ImportMode
	value: string
	/** Link mode: the form it stands in, which can outlive this (kept-form.ts). */
	form?: HeldForm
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

/** The field once `sent` has gone from it: what still has to go, then what was typed or pasted meanwhile. A
 *  longer link that only starts as `sent` did is another one. */
function after(sent: string, left: readonly string[], now: string) {
	const at = now.indexOf(sent)
	const behind = now.slice(at + sent.length)
	const went = at >= 0 && /^(\s|$|https?:)/i.test(behind)
	const kept = went ? `${now.slice(0, at)} ${behind}` : now
	return [...left, kept.trim()].filter(Boolean).join(" ")
}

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
	"Buna sent your files but lost the connection. Look under On the way before you try again."

/**
 * Files up, then the job that names them: done, a notice to show, "lost" (the job's answer never
 * came, so the files must not go again), or nothing (the action said, or the sheet closed).
 */
async function importFilesInto(
	householdId: string,
	url: string | undefined,
	files: readonly StagedFile[],
	via: { route: ImportFiles | undefined; run: RunImport; signal: AbortSignal },
): Promise<"done" | "lost" | ImportNotice | undefined> {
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
		if (!open) return
		const controller = new AbortController()
		closed.current = controller
		return () => controller.abort()
	}, [open])
	return closed
}

/** The files path: send them, then the job. Once that is asked for they have gone, whether or not the sheet
 *  is still there for the answer. */
function useFilesSubmit(options: ImportSubmitOptions & { form: HeldForm; run: RunImport }) {
	const { value, form, tray, onDone } = options
	const { importFiles } = useBackend()
	const closed = useClosed(options.open ?? true)
	return async (householdId: string) => {
		// The link is optional beside files, but what is in the field has to be one.
		const { links, more = [] } = splitIntake(value)
		const [url, ...others] = links
		if (value.trim() && !url) return form.set({ notice: { kind: "invalid" } })
		form.set({ sending: "files", notice: undefined })
		const { signal } = closed.current
		const via = { route: importFiles, run: options.run, signal }
		const outcome = await importFilesInto(householdId, url, form.now().files, via).catch(
			() => ({ kind: "files", message: SEND_COPY.unavailable }) as const,
		)
		form.set({ sending: undefined })
		if (outcome === "done" || outcome === "lost") {
			tray?.clear()
			form.set({ link: after(value, [...others, ...more], form.now().link) })
		}
		if (outcome === "done") return signal.aborted ? undefined : onDone()
		if (outcome)
			form.set({ notice: outcome === "lost" ? { kind: "files", message: LOST } : outcome })
	}
}

/** The links path: each its own import, one after the other. */
function linksSubmit({
	value,
	form,
	run,
	onDone,
}: ImportSubmitOptions & { form: HeldForm; run: RunImport }) {
	return async (householdId: string) => {
		const { links, more = [] } = splitIntake(value)
		if (links.length === 0) return form.set({ notice: { kind: "invalid" } })
		const stays = (urls: string[]) =>
			form.set({ sending: undefined, link: after(value, [...urls, ...more], form.now().link) })
		form.set({ sending: "links", notice: undefined })
		const rejected: RejectedLink[] = []
		const unsure: string[] = []
		for (const [index, url] of links.entries()) {
			// Every failure is said here, under the field, never again in a toast.
			const result = await run({ url, householdId }, INLINE)
			if (!result.ok && result.code === "quota_exceeded") {
				// No imports or no room left: what wasn't imported stays in the field for later.
				const refused = rejected.map((link) => link.url)
				stays([...refused, ...links.slice(index)])
				return form.set({ notice: limitNotice(result, { rejected, unsure }) })
			}
			if (!result.ok) {
				// Sent and unanswered may have landed: never offer it again as if it hadn't.
				if (result.outcome === "unknown") unsure.push(url)
				else rejected.push({ url, reason: result.message })
				continue
			}
			const data = result.data as { outcome?: string; recipeId?: string } | undefined
			if (links.length === 1 && data?.outcome === "exists" && data.recipeId)
				return form.set({
					sending: undefined,
					notice: { kind: "exists", recipeId: data.recipeId },
				})
		}
		stays(rejected.map((link) => link.url))
		if (rejected.length === 0 && unsure.length === 0) return onDone()
		form.set({ notice: { kind: "unfinished", rejected, unsure } })
	}
}

export function useImportSubmit(options: ImportSubmitOptions) {
	const { mode, value, household, sourceUrl, onDone } = options
	const [own] = useState(holdForm)
	const form = options.form ?? own
	const { files, sending, notice } = useSyncExternalStore(form.subscribe, form.now)
	const setNotice = (notice: ImportNotice) => form.set({ notice })
	// The sheet's own import, held to its household; agents use import_recipe (the current one).
	const importRecipe = useRunAction("import_into_household")
	const via = { ...options, form, run: importRecipe.run }
	const submitLinks = linksSubmit(via)
	const submitFiles = useFilesSubmit(via)
	const intake = splitIntake(value)
	const told = mode === "text" || mode === "caption"
	const empty = told
		? !intake.text && intake.links.length === 0
		: !value.trim() && files.length === 0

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
		notice: failed ? { kind: "household" as const, ...failed } : (notice ?? null),
		clear: () => form.set({ notice: undefined }),
		submit,
		empty,
		intake,
		/** Import waits, disabled, until the sheet knows its household. */
		ready: household.id !== undefined,
		pending: importRecipe.pending || sending !== undefined || (options.tray?.waiting ?? 0) > 0,
		/** The photos or the PDF are on their way: nothing can join or leave them. */
		sending: sending === "files",
	}
}
