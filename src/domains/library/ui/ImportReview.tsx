// Review for one import job: reads it live, then hands the extraction to the editor. A job that is
// not (or no longer) in review says where it is instead. `ImportReview` renders in place (S2's
// onboarding step); `ReviewDialog` is the Library's full sheet over the page.
import { useRef } from "react"
import { EmptyState, type EmptyStateProps } from "@/design-system/components/EmptyState"
import { SkeletonBlock } from "@/design-system/components/Skeleton"
import { HoldOpen, useOwnClose } from "@/design-system/presence"
import { Button } from "@/design-system/primitives/button"
import { Drawer, DrawerContent, DrawerTitle } from "@/design-system/primitives/drawer"
import { useImportReview } from "../data"
import type { Extraction } from "../review"
import { type CloseGuard, type LeaveGuard, ReviewEditor, ReviewHeader } from "./ReviewEditor"
import { type ReviewSession, useReviewSession } from "./review-draft"

export interface ImportReviewProps {
	jobId: string
	onClose(): void
	/** After a save: the new recipe (the runner has already said "Recipe saved to your library"). */
	onSaved?(saved: { recipeId: string; slug: string | null }): void
	/** Lets a surrounding sheet ask before an Escape or outside click throws edits away. */
	closeGuard?: CloseGuard
	/** Lets the route ask before Back or a link leaves the review with edits. */
	leaveGuard?: LeaveGuard
	/** The sheet around it is on its way out: it goes with what it showed. */
	leaving?: boolean
}

/** With a `photo`, the block reaches the sheet's own edges. */
type NotReady = Required<Pick<EmptyStateProps, "art" | "title" | "message">> &
	Pick<EmptyStateProps, "photo">

const PULLING: NotReady = {
	art: "heatingKernel",
	title: "Still importing the recipe",
	message: "It opens here the moment it's ready.",
}

const NOT_READY: Record<string, NotReady> = {
	pending: PULLING,
	extracting: PULLING,
	saved: {
		photo: "basil-in-leaf",
		art: "cookbook",
		title: "Already in your library",
		message: "This import was saved.",
	},
	cancelled: {
		art: "coldKernel",
		title: "This import was stopped",
		message: "Import the link again to bring it back.",
	},
	failed: {
		art: "dudKernel",
		title: "This import didn't work",
		message: "Imports says what happened and what to try.",
	},
}

export function ImportReview(props: ImportReviewProps) {
	return <ReviewBody {...props} session={useReviewSession()} />
}

function ReviewBody(props: ImportReviewProps & { session: ReviewSession }) {
	const { jobId, onClose, leaving = false, ...editor } = props
	// Read and saved in the household the review opened in, whatever another tab switches to. The
	// read waits for that household: starting unscoped and re-reading scoped would remount the
	// editor and lose the first edits.
	const { household, shown, saving } = props.session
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
			<div aria-busy className="flex flex-col gap-xl">
				<ReviewHeader onClose={onClose} />
				<SkeletonBlock className="h-26 w-full shrink-0 rounded-card" />
				<SkeletonBlock className="mt-xl h-26 w-full shrink-0 rounded-card" />
				<SkeletonBlock className="mt-xl h-60 w-full shrink-0 rounded-card" />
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
	// Its own save makes the job "saved" a moment before the sheet closes; the editor stays through
	// that and the exit instead of turning into "Already in your library".
	if (!leaving && !saving.current) shown.current = review.data
	const data = shown.current ?? review.data
	if (data.status !== "review" || !data.extracted) {
		const copy = NOT_READY[data.status] ?? PULLING
		return (
			<EmptyState
				art={copy.art}
				photo={copy.photo}
				title={copy.title}
				message={data.status === "failed" ? (data.error ?? copy.message) : copy.message}
				action={<Button onClick={onClose}>Close</Button>}
				className={copy.photo ? "-mx-lg pt-0" : "pt-xl"}
			/>
		)
	}
	return (
		<ReviewEditor
			key={data.jobId}
			review={{ ...data, extracted: data.extracted as Extraction }}
			onClose={onClose}
			{...editor}
		/>
	)
}

export interface ReviewDialogProps extends Omit<ImportReviewProps, "jobId"> {
	/** The job under review; null keeps the sheet closed. */
	jobId: string | null
}

/** The review as a sheet over the page (the phone sheet at its full height, a wide panel on desktop:
 *  an editor needs more than the two dialog widths). Held until it has left, with what it showed. */
export function ReviewDialog({ jobId, ...rest }: ReviewDialogProps) {
	return (
		<HoldOpen value={jobId}>
			{(shown) => <OpenReview key={shown} jobId={shown} leaving={jobId === null} {...rest} />}
		</HoldOpen>
	)
}

function OpenReview({ jobId, onSaved, leaveGuard, leaving, ...rest }: ImportReviewProps) {
	const onClose = useOwnClose(rest.onClose)
	const session = useReviewSession()
	const closeGuard: CloseGuard = useRef(null)
	return (
		<Drawer
			open
			onOpenChange={(open) => {
				if (!open && closeGuard.current?.() !== false) onClose()
			}}
		>
			{/* Solid ground: its header stays over the lines that scroll under it. */}
			<DrawerContent className="h-full bg-background! desktop:h-auto desktop:w-[42rem]">
				<DrawerTitle className="sr-only">Review recipe</DrawerTitle>
				<ReviewBody
					jobId={jobId}
					onClose={onClose}
					onSaved={onSaved}
					closeGuard={closeGuard}
					leaveGuard={leaveGuard}
					leaving={leaving}
					session={session}
				/>
			</DrawerContent>
		</Drawer>
	)
}
