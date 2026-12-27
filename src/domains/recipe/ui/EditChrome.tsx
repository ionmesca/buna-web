// The editor's frame (native RecipeEditView's header): Cancel, the title and Save over a centred
// column on the cover, and what the cover shows instead of an editor: a skeleton while the recipe
// loads, Retry when the read fails, and a way back when it is missing or archived.
import type { ReactNode } from "react"
import type { Loadable } from "@/backend"
import { ConfirmDialog } from "@/design-system/components/ConfirmDialog"
import { EmptyState } from "@/design-system/components/EmptyState"
import { SkeletonBlock } from "@/design-system/components/Skeleton"
import { Button } from "@/design-system/primitives/button"
import type { RecipeEditSource } from "../data"

export const PAGE =
	"fixed inset-0 overflow-y-auto bg-background text-label-primary [scrollbar-gutter:stable_both-edges]"
export const COLUMN =
	"mx-auto flex w-full max-w-[640px] flex-col gap-xxl px-(--chrome-edge-inset) pb-[calc(env(safe-area-inset-bottom)+var(--spacing-xxl))]"

export function Header({
	title = "Edit recipe",
	onCancel,
	busy = false,
	save,
}: {
	title?: string
	onCancel(): void
	/** A save is on its way: it lands or fails before anything can be left. */
	busy?: boolean
	save?: { onSave(): void; disabled: boolean; title?: string }
}) {
	return (
		<header className="sticky top-0 z-10 grid grid-cols-[1fr_auto_1fr] items-center gap-sm bg-background pt-[calc(env(safe-area-inset-top)+var(--spacing-sm))] pb-sm">
			<Button
				variant="quiet"
				size="sm"
				className="-ml-md justify-self-start"
				disabled={busy}
				onClick={onCancel}
			>
				Cancel
			</Button>
			<h1 className="text-row-title text-label-primary">{title}</h1>
			{save ? (
				<Button
					variant="ordinary"
					size="sm"
					// Nothing to save is plain grey words (native); the button arrives with the first edit.
					className="justify-self-end disabled:bg-transparent disabled:text-placeholder disabled:opacity-100"
					disabled={save.disabled}
					title={save.title}
					onClick={save.onSave}
				>
					Save
				</Button>
			) : null}
			{/* Rows dissolve as they reach the bar. At rest it lies on the gap above the first card. */}
			<div aria-hidden className="edge-fade-top absolute inset-x-0 top-full h-xxl" />
		</header>
	)
}

function Frame({ onClose, children }: { onClose(): void; children: ReactNode }) {
	return (
		<div className={PAGE}>
			<div className={COLUMN}>
				<Header onCancel={onClose} />
				{children}
			</div>
		</div>
	)
}

/** The cover for a read that is not an editable recipe (yet). */
export function EditStates({
	loaded,
	onClose,
}: {
	loaded: Loadable<RecipeEditSource | null>
	onClose(): void
}) {
	if (loaded.status === "loading")
		return (
			<Frame onClose={onClose}>
				<div aria-hidden className="flex flex-col gap-lg">
					<SkeletonBlock className="h-26 w-full rounded-card" />
					<SkeletonBlock className="h-60 w-full rounded-card" />
				</div>
			</Frame>
		)
	const close = (
		<Button variant="ordinary" onClick={onClose}>
			Back to recipe
		</Button>
	)
	if (loaded.status === "error")
		return (
			<Frame onClose={onClose}>
				<EmptyState
					art="toast"
					title="Couldn't load this recipe"
					message="Check your connection and try again."
					action={
						<Button variant="ordinary" onClick={loaded.retry}>
							Retry
						</Button>
					}
				/>
			</Frame>
		)
	return (
		<Frame onClose={onClose}>
			{loaded.data?.archived ? (
				<EmptyState
					art="jarShelf"
					title="This recipe is archived"
					message="Restore it from the Library to make changes."
					action={close}
				/>
			) : (
				<EmptyState
					art="gingerbread"
					title="This recipe isn't here"
					message="It may have been archived or deleted."
					action={close}
				/>
			)}
		</Frame>
	)
}

/** "Discard changes?" in native's words: Discard leaves, anything else stays with the edits. */
export function DiscardDialog({
	open,
	onStay,
	onDiscard,
}: {
	open: boolean
	onStay(): void
	onDiscard(): void
}) {
	return (
		<ConfirmDialog
			open={open}
			onOpenChange={(next) => !next && onStay()}
			title="Discard changes?"
			description="Your edits won't be saved."
			confirmLabel="Discard changes"
			onConfirm={onDiscard}
		/>
	)
}
