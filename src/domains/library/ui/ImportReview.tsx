// Review for one import job: reads it live, then hands the extraction to the editor. A job that is
// not (or no longer) in review says where it is instead. `ImportReview` renders in place (S2's
// onboarding step); `ReviewDialog` is the Library's full sheet over the page.
import { useRef } from "react"
import { EmptyState, type EmptyStateProps } from "@/design-system/components/EmptyState"
import { SkeletonText } from "@/design-system/components/Skeleton"
import { Button } from "@/design-system/primitives/button"
import { Dialog, DialogContent, DialogTitle } from "@/design-system/primitives/dialog"
import { useImportReview } from "../data"
import type { Extraction } from "../review"
import { useOpenedHousehold } from "./opened-household"
import { type CloseGuard, type LeaveGuard, ReviewEditor } from "./ReviewEditor"

export interface ImportReviewProps {
	jobId: string
	onClose(): void
	/** After a save: the new recipe (the runner has already said "Recipe saved to your library"). */
	onSaved?(saved: { recipeId: string; slug: string | null }): void
	/** Lets a surrounding sheet ask before an Escape or outside click throws edits away. */
	closeGuard?: CloseGuard
	/** Lets the route ask before Back or a link leaves the review with edits. */
	leaveGuard?: LeaveGuard
}

type NotReady = Required<Pick<EmptyStateProps, "art" | "title" | "message">> &
	Pick<EmptyStateProps, "photo">

const PULLING: NotReady = {
	art: "kettle",
	title: "Still pulling the recipe",
	message: "It opens here the moment it's ready.",
}

const NOT_READY: Record<string, NotReady> = {
	pending: PULLING,
	extracting: PULLING,
	saved: {
		photo: "basil-in-leaf",
		art: "cookbook",
		title: "Already in your Library",
		message: "This import was saved.",
	},
	cancelled: {
		art: "notepad",
		title: "This import was stopped",
		message: "Import the link again to bring it back.",
	},
	failed: {
		art: "toast",
		title: "This import didn't work",
		message: "Imports says what happened and what to try.",
	},
}

export function ImportReview({
	jobId,
	onClose,
	onSaved,
	closeGuard,
	leaveGuard,
}: ImportReviewProps) {
	// Read and saved in the household the review opened in, whatever another tab switches to. The
	// read waits for that household: starting unscoped and re-reading scoped would remount the
	// editor and lose the first edits.
	const household = useOpenedHousehold()
	const review = useImportReview(household.id ? jobId : null, household.id)
	if (household.failed)
		return (
			<EmptyState
				art="toast"
				title="Couldn't open this import"
				message={household.failed.message}
				action={
					household.failed.retry ? (
						<Button onClick={household.failed.retry}>Retry</Button>
					) : (
						<Button onClick={onClose}>Close</Button>
					)
				}
				className="pt-xl"
			/>
		)
	if (review.status === "loading")
		return (
			<div aria-busy className="flex flex-col gap-lg py-lg">
				<SkeletonText lines={1} className="w-1/2" />
				<SkeletonText lines={4} />
				<SkeletonText lines={3} />
			</div>
		)
	if (review.status === "error")
		return (
			<EmptyState
				art="toast"
				title="Couldn't open this import"
				message={review.error.message}
				action={<Button onClick={review.retry}>Retry</Button>}
				className="pt-xl"
			/>
		)
	const { data } = review
	if (data.status !== "review" || !data.extracted) {
		const copy = NOT_READY[data.status] ?? PULLING
		return (
			<EmptyState
				art={copy.art}
				photo={copy.photo}
				title={copy.title}
				message={data.status === "failed" ? (data.error ?? copy.message) : copy.message}
				action={<Button onClick={onClose}>Close</Button>}
				// The photo reaches the sheet's own edges.
				className={copy.photo ? "-mx-lg pt-0" : "pt-xl"}
			/>
		)
	}
	return (
		<ReviewEditor
			key={data.jobId}
			review={{ ...data, extracted: data.extracted as Extraction }}
			household={household}
			onClose={onClose}
			onSaved={onSaved}
			closeGuard={closeGuard}
			leaveGuard={leaveGuard}
		/>
	)
}

export interface ReviewDialogProps extends Omit<ImportReviewProps, "jobId"> {
	/** The job under review; null keeps the sheet closed. */
	jobId: string | null
}

/** The review as a sheet over the page (a phone sheet, a wide centred panel on desktop). */
export function ReviewDialog({ jobId, onClose, onSaved, leaveGuard }: ReviewDialogProps) {
	const closeGuard: CloseGuard = useRef(null)
	return (
		<Dialog
			open={jobId !== null}
			onOpenChange={(open) => {
				if (!open && closeGuard.current?.() !== false) onClose()
			}}
		>
			<DialogContent className="desktop:max-w-2xl top-[max(var(--spacing-sm),env(safe-area-inset-top))] desktop:top-1/2 desktop:max-h-[calc(100dvh-var(--spacing-xxl)*2)]">
				<DialogTitle className="sr-only">Review recipe</DialogTitle>
				{jobId ? (
					<ImportReview
						jobId={jobId}
						onClose={onClose}
						onSaved={onSaved}
						closeGuard={closeGuard}
						leaveGuard={leaveGuard}
					/>
				) : null}
			</DialogContent>
		</Dialog>
	)
}
