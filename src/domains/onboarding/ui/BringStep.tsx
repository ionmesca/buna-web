// "Bring a few recipes" (PLAN 1.7a branch 3): nothing to plan from yet, so paste up to three links
// or type one out. Each starts an import into the household this form opened in; rows follow jobs
// live, and one ready for review opens the Library's review. Once the household has a recipe,
// "Plan my meals" makes the first plan from it. "Let Buna find some" shows only when the agent can
// search the web, and asks it (S8's ask_buna) to find and save three dinners.
import { useState } from "react"
import { useRunAction } from "@/actions"
import { Button } from "@/design-system/primitives/button"
import { Textarea } from "@/design-system/primitives/textarea"
import { type ImportJob, libraryScreens, useImports } from "@/domains/library"
import { type KeepOffPick, keepOffLines } from "../allergens"
import { usePlanSources } from "../data"
import { findAsk, splitBrought, stillToBring } from "./bring-ui"
import { Frame, PrimaryButton, SecondaryButton } from "./Frame"

export interface BringStepProps {
	picks: KeepOffPick[]
	onBack: () => void
	onSkip: () => void
	skipping?: boolean
	/** Recipes are in: ask for the first plan again. */
	onRecipes: () => void
	/** The agent is finding recipes: follow it in Chat. */
	onChat: () => void
	/** A job is ready for review in the Library. */
	onReview: (jobId: string) => void
}

const STATUS: Record<ImportJob["status"], string> = {
	pending: "Waiting…",
	extracting: "Reading…",
	review: "Ready to review",
	saved: "Saved",
	failed: "Couldn’t import this one",
	cancelled: "Stopped",
}

function JobRows({ ids, onReview }: { ids: string[]; onReview: (jobId: string) => void }) {
	const jobs = useImports()
	if (ids.length === 0 || jobs.status !== "ready") return null
	const mine = jobs.data.filter((job) => ids.includes(job.id))
	return (
		<ul aria-label="Your imports" aria-live="polite" className="mt-xl flex flex-col gap-sm">
			{mine.map((job) => (
				<li key={job.id} className="flex min-h-11 items-center gap-md">
					<span className="flex min-w-0 flex-1 flex-col">
						<span className="truncate text-row-title text-label-primary">
							{job.title ?? job.url ?? "Your recipe"}
						</span>
						<span
							className={
								job.status === "failed"
									? "text-subtitle text-error-ink"
									: "text-subtitle text-label-secondary"
							}
						>
							{job.status === "failed" && job.error ? job.error : STATUS[job.status]}
						</span>
					</span>
					{job.status === "review" ? (
						<Button
							variant="ordinary"
							size="sm"
							className="pointer-coarse:min-h-(--touch-target)"
							onClick={() => onReview(job.id)}
						>
							Review
						</Button>
					) : null}
				</li>
			))}
		</ul>
	)
}

/** Starting imports and asking the agent, with the one calm failure line both share. */
function useBring(picks: KeepOffPick[], onChat: () => void) {
	const household = libraryScreens.useOpenedHousehold()
	const importRecipe = useRunAction("import_into_household")
	const askBuna = useRunAction("ask_buna")
	const [text, setText] = useState("")
	const [started, setStarted] = useState<string[]>([])
	const [error, setError] = useState<string | null>(null)
	const bring = async () => {
		const householdId = household.id
		if (importRecipe.pending || !householdId || !text.trim()) return
		if (household.moved)
			return setError(
				`You switched to ${household.moved.to} in another tab, so nothing was imported. Close this and open it again to import into ${household.moved.to}.`,
			)
		setError(null)
		const brought = splitBrought(text)
		const ids: string[] = []
		const failed: boolean[] = []
		for (const input of brought) {
			const result = await importRecipe.run({ ...input, householdId }, { failureShown: "inline" })
			failed.push(!result.ok)
			if (!result.ok) {
				setError(result.message)
				continue
			}
			const jobId = (result.data as { jobId?: string } | undefined)?.jobId
			if (jobId) ids.push(jobId)
		}
		setStarted((now) => [...now, ...ids])
		// Only what failed stays in the field, so pressing Bring these again retries just those.
		setText(stillToBring(brought, failed))
	}
	const find = async () => {
		setError(null)
		const result = await askBuna.run({ message: findAsk(keepOffLines(picks)) })
		if (result.ok) onChat()
		else setError(result.message)
	}
	return {
		text,
		setText,
		started,
		error: household.failed?.message ?? error,
		retryHousehold: household.failed?.retry,
		ready: household.id !== undefined,
		bring: () => void bring(),
		find: () => void find(),
		bringing: importRecipe.pending,
		finding: askBuna.pending,
	}
}

export function BringStep({
	picks,
	onBack,
	onSkip,
	skipping,
	onRecipes,
	onChat,
	onReview,
}: BringStepProps) {
	const sources = usePlanSources()
	const { text, setText, started, error, retryHousehold, ready, bring, find, bringing, finding } =
		useBring(picks, onChat)
	const have = sources.status === "ready" ? sources.data.householdRecipes : 0
	const canSearch = sources.status === "ready" && sources.data.webSearch
	const cannotBring = bringing || !text.trim() || !ready
	return (
		<Frame
			title="Bring a few recipes"
			step={{ at: 2, of: 3 }}
			onBack={onBack}
			onSkip={onSkip}
			skipping={skipping}
			primary={
				<>
					{error ? (
						<div role="alert" className="pb-sm text-center text-body text-error-ink">
							<p>{error}</p>
							{retryHousehold ? (
								<Button variant="quiet" size="sm" onClick={retryHousehold}>
									Retry
								</Button>
							) : null}
						</div>
					) : null}
					{have > 0 ? (
						<PrimaryButton onClick={onRecipes}>Plan my meals</PrimaryButton>
					) : (
						<PrimaryButton onClick={bring} disabled={cannotBring}>
							Bring these
						</PrimaryButton>
					)}
				</>
			}
			secondary={
				canSearch ? (
					<SecondaryButton onClick={find} disabled={finding}>
						Let Buna find some
					</SecondaryButton>
				) : null
			}
		>
			<Textarea
				value={text}
				onChange={(event) => setText(event.target.value)}
				placeholder="Paste up to 3 links, or type a recipe out"
				aria-label="Recipe links or a recipe"
				rows={3}
				className="min-h-32 rounded-card px-lg py-md text-row-title"
			/>
			{have > 0 ? (
				<Button
					variant="ordinary"
					size="md"
					className="mt-md self-start"
					onClick={bring}
					disabled={cannotBring}
				>
					Bring these
				</Button>
			) : null}
			<JobRows ids={started} onReview={onReview} />
		</Frame>
	)
}
