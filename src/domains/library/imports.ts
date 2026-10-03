// Import jobs (S5 owns; interface stub by P0.3): the hooks onboarding's "Bring a few recipes" step
// and the Library's imports list share.
import type { Loadable } from "@/backend"

/** The backend's own import states (`importTypes.ts`). */
export type ImportStatus = "pending" | "extracting" | "review" | "saved" | "failed" | "cancelled"

export interface ImportJob {
	id: string
	status: ImportStatus
	/** The page it came from (`url`); absent for pasted text and photos. */
	url?: string
	/** The recipe title once extracted (`extractedData.title`). */
	title?: string
	/** The saved recipe, once saved. */
	recipeId?: string
	/** Calm copy for a failed job. */
	error?: string
}

const loading = { status: "loading" } as const

/** The household's visible import jobs (`importJobs:getVisibleJobs`), newest first. */
export function useImports(): Loadable<ImportJob[]> {
	return loading
}

/** One job, live; null once it is gone. */
export function useImportJob(_jobId: string): Loadable<ImportJob | null> {
	return loading
}

/** Edge parse of one `importJobs` row. */
export function readImportJob(_raw: unknown): ImportJob {
	throw new Error("readImportJob is not built yet (S5)")
}
