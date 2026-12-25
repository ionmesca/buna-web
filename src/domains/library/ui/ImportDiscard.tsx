// Taking an import off the Imports page while its recipe still waits for a review: the question first,
// then the removal.
import { useState } from "react"
import { useRunAction } from "@/actions"
import { ConfirmDialog } from "@/design-system/components/ConfirmDialog"
import { HoldOpen } from "@/design-system/presence"

/**
 * Removing a recipe that waits for its review: stopped, then taken off the list. Its row is gone from
 * the press on, so it never passes through Done; if the answer is no, it is back.
 */
export function useDiscard() {
	const stop = useRunAction("cancel_import")
	const remove = useRunAction("remove_import")
	const [gone, setGone] = useState<string | null>(null)
	const discard = async (jobId: string) => {
		setGone(jobId)
		const done = (await stop.run({ jobId })).ok && (await remove.run({ jobId })).ok
		if (!done) setGone(null)
	}
	return { gone, discard }
}

/** Whether a recipe that waits for its review may go. */
export function DiscardQuestion({
	jobId,
	onClose,
	onDiscard,
}: {
	jobId: string | null
	onClose(): void
	onDiscard(jobId: string): void
}) {
	return (
		<HoldOpen value={jobId}>
			{(asked) => (
				<ConfirmDialog
					open
					onOpenChange={(open) => !open && onClose()}
					title="Remove this import?"
					description="The recipe Buna pulled goes with it."
					confirmLabel="Remove from Imports"
					onConfirm={() => onDiscard(asked)}
				/>
			)}
		</HoldOpen>
	)
}
