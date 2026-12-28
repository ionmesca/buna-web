// The far end of the catalog's Save button (heybuna.com/catalog, `/save/<recipe>`): the recipe goes into
// the Library as the catalog has it, and opens. One the Library already has just opens. Nothing is
// asked and nothing drawn but the wait; what goes wrong is Add a recipe's to show, with its Retry.
// A self-hosted Buna imports nothing: it saves the recipe if it came with Buna, else its toast says so.
import { type ReactNode, useEffect, useRef, useState } from "react"
import { useRunAction } from "@/actions"
import { useAssistantAnswer, useSession } from "@/backend"
import { recipePath } from "@/domains/recipe"
import { useImportJob } from "../data"

/** A saved copy takes a second or two. Longer, and Add a recipe shows how it is getting on. */
const PATIENCE_MS = 10_000
const LIBRARY = "/library"
const ADDING = "/library?sheet=import"
/** A recipe's name in a catalog address; anything else is no catalog recipe. */
const SLUG = /^[a-z0-9-]+$/

export interface SaveFromCatalogProps {
	/** The recipe's name in the catalog's address. */
	slug: string
	/** What shows meanwhile (the app's own wait). */
	wait: ReactNode
	/** Goes on, in place of this address, so Back leads to the catalog. */
	go(to: string): void
}

export function SaveFromCatalog({ slug, wait, go }: SaveFromCatalogProps) {
	// The household is the backend's to say: this page has no form that one could be fixed for, and the
	// one remembered from the last visit may no longer be the person's.
	const { run: importIt } = useRunAction("import_recipe")
	const { run: addStarter } = useRunAction("add_starter_recipe")
	const assistant = useAssistantAnswer()
	const signedIn = useSession().status === "signedIn"
	const [jobId, setJobId] = useState<string>()
	const asked = useRef(false)
	const lost = !SLUG.test(slug)

	useEffect(() => {
		if (asked.current) return
		if (lost) return go(LIBRARY)
		if (!signedIn || assistant === undefined) return
		asked.current = true
		const saving = assistant
			? importIt({ url: `https://heybuna.com/catalog/${slug}` })
			: addStarter({ slug })
		void saving.then((result) => {
			const data = (result.ok ? result.data : undefined) as
				| { recipeId?: string; jobId?: string }
				| undefined
			if (data?.recipeId) go(recipePath(data.recipeId))
			else if (data?.jobId) setJobId(data.jobId)
			// A refusal says why in its toast.
			else go(LIBRARY)
		})
	}, [lost, signedIn, assistant, slug, importIt, addStarter, go])

	return (
		<>
			{wait}
			{jobId ? <Arrival jobId={jobId} go={go} /> : null}
		</>
	)
}

/** Watches the save, and goes on to the recipe once it is in. */
function Arrival({ jobId, go }: { jobId: string; go(to: string): void }) {
	const job = useImportJob(jobId)
	const saved = job.status === "ready" ? job.data?.recipeId : undefined
	const stopped =
		job.status === "error" ||
		(job.status === "ready" && (job.data === null || job.data.status === "failed"))
	const to = saved ? recipePath(saved) : stopped ? ADDING : undefined
	useEffect(() => {
		if (to) return go(to)
		const timer = setTimeout(() => go(ADDING), PATIENCE_MS)
		return () => clearTimeout(timer)
	}, [to, go])
	return null
}
