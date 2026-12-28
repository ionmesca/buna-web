// A recipe in words (native's "tell it to me" door): told in the person's own, or the caption of a post
// that hid it, for the household the sheet opened in. What was typed never goes without a question.
import { useState } from "react"
import { useOnItsWay } from "@/backend"
import { ConfirmDialog } from "@/design-system/components/ConfirmDialog"
import { InputDrawer, InputDrawerField } from "@/design-system/components/InputDrawer"
import { HoldOpen, useOwnClose } from "@/design-system/presence"
import { ImportNoticeLine } from "./ImportNotice"
import { useImportSubmit } from "./import-submit"
import { useOpenedHousehold } from "./opened-household"
import { type LeaveGuard, useDiscardGuards } from "./review-guards"

/** What is being written: a recipe, or the text a post kept to itself. */
export type Writing = { mode: "text" } | { mode: "caption"; sourceUrl?: string }

const COPY = {
	text: {
		title: "Write it",
		prompt: "Its name, what goes in and how to make it.",
		label: "Recipe",
		placeholder: "Grandma's lentil soup…",
	},
	caption: {
		title: "Add the text",
		prompt: "Open the post, copy its caption and paste it here.",
		label: "Caption",
		placeholder: "The caption…",
	},
}

export interface WriteSheetProps {
	/** Null closes it. */
	writing: Writing | null
	onClose(): void
	/** Held by the route's blocker: asked before Back or a link leaves a recipe half told. */
	leaveGuard?: LeaveGuard
}

export function WriteSheet({ writing, ...rest }: WriteSheetProps) {
	return (
		<HoldOpen value={writing}>{(held) => <WriteForm {...rest} {...{ writing: held }} />}</HoldOpen>
	)
}

function WriteForm({
	writing,
	onClose,
	leaveGuard,
}: Omit<WriteSheetProps, "writing"> & { writing: Writing }) {
	const { mode } = writing
	const copy = COPY[mode]
	const [value, setValue] = useState("")
	const close = useOwnClose(onClose)
	const { notice, clear, submit, empty, ready, pending } = useImportSubmit({
		mode,
		value,
		household: useOpenedHousehold(),
		sourceUrl: writing.mode === "caption" ? writing.sourceUrl : undefined,
		onDone: close,
	})
	const onItsWay = useOnItsWay(pending)
	// A recipe in the person's own words is not somewhere else to paste again.
	const { requestClose, question } = useDiscardGuards({
		edited: mode === "text" && value.trim() !== "",
		busy: onItsWay && mode === "text",
		onClose: close,
		leaveGuard,
	})
	return (
		<InputDrawer
			onOpenChange={(open) => !open && requestClose()}
			size="wide"
			title={copy.title}
			description={copy.prompt}
			action="Add"
			ready={!empty && !pending && ready}
			onSubmit={() => void submit()}
			fields={
				<InputDrawerField
					label={copy.label}
					value={value}
					onValueChange={(next) => {
						setValue(next)
						clear()
					}}
					placeholder={copy.placeholder}
					// What is being sent is what stands here.
					readOnly={pending}
					rows={8}
				/>
			}
		>
			<ImportNoticeLine notice={notice} />
			<ConfirmDialog
				{...question}
				title="Discard changes?"
				description="Your edits won't be saved."
				confirmLabel="Discard changes"
			/>
		</InputDrawer>
	)
}
