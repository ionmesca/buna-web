// The editor's frame (native RecipeEditView's header): Cancel, the title and Save over a centred
// column on the cover, and what the cover shows instead of an editor: a skeleton while the recipe
// loads, Retry when the read fails, and a way back when it is missing or archived.
import type { ReactNode } from "react"
import type { Loadable } from "@/backend"
import { ConfirmDialog } from "@/design-system/components/ConfirmDialog"
import { EmptyState } from "@/design-system/components/EmptyState"
import { SkeletonBlock, SkeletonText } from "@/design-system/components/Skeleton"
import { Button } from "@/design-system/primitives/button"
import type { RecipeEditSource } from "../data"

export const PAGE =
	"fixed inset-0 overflow-y-auto bg-background text-label-primary [scrollbar-gutter:stable]"
export const COLUMN =
	"mx-auto flex w-full max-w-[640px] flex-col gap-xl px-lg pb-[calc(env(safe-area-inset-bottom)+var(--spacing-xxl))]"

export function Header({
	onCancel,
	save,
}: {
	onCancel(): void
	save?: { onSave(): void; disabled: boolean; title?: string }
}) {
	return (
		<header className="sticky top-0 z-10 -mx-lg grid grid-cols-[1fr_auto_1fr] items-center gap-sm bg-background px-lg pt-[calc(env(safe-area-inset-top)+var(--spacing-sm))] pb-sm">
			<Button variant="quiet" size="sm" className="justify-self-start" onClick={onCancel}>
				Cancel
			</Button>
			<h1 className="text-row-title text-label-primary">Edit recipe</h1>
			{save ? (
				<Button
					variant="ordinary"
					size="sm"
					className="justify-self-end"
					disabled={save.disabled}
					title={save.title}
					onClick={save.onSave}
				>
					Save
				</Button>
			) : null}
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
					<SkeletonBlock className="h-9 w-full" />
					<SkeletonText lines={4} />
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
					icon="warning"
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
					art="recipeBox"
					title="This recipe is archived"
					message="Restore it from the Library to make changes."
					action={close}
				/>
			) : (
				<EmptyState
					art="eggshell"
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
			description="Your edits to this recipe won't be saved."
			confirmLabel="Discard changes"
			onConfirm={onDiscard}
		/>
	)
}
