// Submitting the import sheet: one link, many links (each its own import), or the recipe told as
// text, all for the household the sheet opened in. What comes back as a notice: a paste that is
// not a link, a link the Library already has, a household switched in another tab (nothing is
// imported), and the links that didn't go through: those the backend refused (the field keeps
// only those, ready to try again) and those whose answer was lost (they may be in, so the notice
// lists them and points to Imports instead of offering them again).
import { type FormEvent, useState } from "react"
import { useRunAction } from "@/actions"
import { splitIntake } from "../browse"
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
	/** The household's imports for the month ran out: the backend's sentence, the way to Plan, and
	 *  in a paste of many, the links before it that didn't go through. */
	| { kind: "limit"; message: string; rejected: RejectedLink[]; unsure: string[] }

export interface ImportSubmitOptions {
	mode: ImportMode
	value: string
	setValue(next: string): void
	household: OpenedHousehold
	/** Caption mode: the post the caption belongs to. */
	sourceUrl?: string
	onDone(): void
}

const INLINE = { failureShown: "inline" } as const

export function useImportSubmit(options: ImportSubmitOptions) {
	const { mode, value, setValue, household, sourceUrl, onDone } = options
	const [notice, setNotice] = useState<ImportNotice | null>(null)
	// The sheet's own import, held to its household; agents use import_recipe (the current one).
	const importRecipe = useRunAction("import_into_household")
	const intake = splitIntake(value)
	const told = mode === "text" || mode === "caption"
	const empty = told ? !intake.text && intake.links.length === 0 : !value.trim()

	const submitLinks = async (householdId: string) => {
		if (intake.links.length === 0) return setNotice({ kind: "invalid" })
		const links = mode === "link" ? intake.links.slice(0, 1) : intake.links
		const rejected: RejectedLink[] = []
		const unsure: string[] = []
		for (const [index, url] of links.entries()) {
			// Every failure is said here, under the field, never again in a toast.
			const result = await importRecipe.run({ url, householdId }, INLINE)
			if (!result.ok && result.code === "quota_exceeded") {
				// The month's imports ran out: what wasn't imported stays in the field for later.
				setValue([...rejected.map((link) => link.url), ...links.slice(index)].join("\n"))
				return setNotice({ kind: "limit", message: result.message, rejected, unsure })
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

	const submit = async (event: FormEvent) => {
		event.preventDefault()
		// Nothing leaves before the household is known: an unscoped import would follow whichever
		// household is current at the moment it lands.
		const householdId = household.id
		if (empty || importRecipe.pending || !householdId) return
		if (household.moved) return setNotice({ kind: "moved", to: household.moved.to })
		if (!told) return submitLinks(householdId)
		const result = await importRecipe.run(
			{ preExtractedText: value.trim(), ...(sourceUrl ? { url: sourceUrl } : {}), householdId },
			INLINE,
		)
		if (result.ok) return onDone()
		if (result.code === "quota_exceeded")
			return setNotice({ kind: "limit", message: result.message, rejected: [], unsure: [] })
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
		pending: importRecipe.pending,
	}
}
