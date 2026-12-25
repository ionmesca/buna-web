// Bringing recipes in (native ImportLinkView, BulkImportView and the "tell it to me" door): one link,
// photos or a PDF (with the link if there is one), many links at once, or the recipe told as text,
// for the household the sheet opened in. Each link
// becomes its own import; a link the Library already has says so and offers the recipe; links the
// backend refused stay in the field with why. The cards in the grid take it from there.
import { useState } from "react"
import { useOnItsWay } from "@/backend"
import { ConfirmDialog } from "@/design-system/components/ConfirmDialog"
import { InputDrawer, InputDrawerField } from "@/design-system/components/InputDrawer"
import { HoldOpen, useOwnClose } from "@/design-system/presence"
import { Button } from "@/design-system/primitives/button"
import { importLabel } from "../attachments"
import { MAX_LINKS_AT_ONCE } from "../browse"
import { ImportNoticeLine } from "./ImportNotice"
import { type ImportFilesTray, useCanAttach, useImportFiles } from "./import-files"
import { type ImportMode, useImportSubmit } from "./import-submit"
import { useOpenedHousehold } from "./opened-household"
import { type LeaveGuard, useDiscardGuards } from "./review-guards"
import { StagedFiles } from "./StagedFiles"

export type { ImportMode } from "./import-submit"

interface Copy {
	title: string
	prompt: string
	label: string
	placeholder: string
	/** Lines to start with; a link is one line. */
	rows?: number
}

const COPY: Record<ImportMode, Copy> = {
	link: {
		title: "Import recipe",
		prompt: "Instagram, TikTok, YouTube or any recipe site.",
		label: "Link",
		placeholder: "https://…",
	},
	many: {
		title: "Paste many at once",
		prompt: `One link per line, up to ${MAX_LINKS_AT_ONCE}.`,
		label: "Links",
		rows: 5,
		placeholder: "https://…",
	},
	caption: {
		title: "Paste the caption",
		prompt: "Open the post, copy its caption and paste it here.",
		label: "Caption",
		rows: 8,
		placeholder: "The caption…",
	},
	text: {
		title: "Tell it to me",
		prompt: "Its name, what goes in and how to make it.",
		label: "Recipe",
		rows: 8,
		placeholder: "Grandma's lentil soup…",
	},
}

export interface ImportSheetProps {
	open: boolean
	mode: ImportMode
	/** The post the caption belongs to, or the link the photos are for. */
	sourceUrl?: string
	/** Asked for as "Attach a photo": the picker opens with the sheet. */
	attach?: boolean
	onOpenChange(open: boolean): void
	/** Held by the route's blocker: asked before Back or a link leaves a recipe half told. */
	leaveGuard?: LeaveGuard
}

export function ImportSheet({ open, mode, sourceUrl, attach, ...rest }: ImportSheetProps) {
	return (
		<HoldOpen value={open && { mode, sourceUrl, attach }}>
			{(form) => <ImportForm {...form} {...rest} open={open} />}
		</HoldOpen>
	)
}

const ATTACHED_PROMPT = "Buna reads what you attached. Add the link too if you have one."

/** Three of them and Import share one row on desktop. */
const WAY = "desktop:min-h-10 desktop:px-sm"

/** Without a link: a photo or a PDF, many at once, or the recipe in the person's own words. */
function OtherWays({
	files,
	onPick,
}: {
	files: ImportFilesTray | undefined
	onPick(mode: ImportMode): void
}) {
	return (
		<>
			{files?.field}
			{files?.items.length === 0 && files.waiting === 0 ? (
				<Button variant="quiet" className={WAY} onClick={files.pick}>
					Snap or attach
				</Button>
			) : null}
			<Button variant="quiet" className={WAY} onClick={() => onPick("many")}>
				Paste many at once
			</Button>
			<Button variant="quiet" className={WAY} onClick={() => onPick("text")}>
				No link? Tell it to me
			</Button>
		</>
	)
}

/** Photos and a PDF ride with the link form only; nothing offers them where they can't be sent. */
function useTray(mode: ImportMode, attach = false): ImportFilesTray | undefined {
	const files = useImportFiles({ opens: attach })
	return useCanAttach() && mode === "link" ? files : undefined
}

function ImportForm({ mode: opened, sourceUrl, attach, open, ...sheet }: ImportSheetProps) {
	const { onOpenChange, leaveGuard } = sheet
	// The link sheet can turn into the many-links one or the told-recipe one.
	const [mode, setMode] = useState(opened)
	// Fixed for the sheet's whole life, across its link, many-links and told forms.
	const household = useOpenedHousehold()
	const files = useTray(mode, attach)
	const staged = files?.items ?? []
	const waiting = files?.waiting ?? 0
	const copy = COPY[mode]
	const [value, setValue] = useState((opened === "link" && sourceUrl) || "")
	const close = useOwnClose(() => onOpenChange(false))
	const { notice, clear, submit, empty, intake, ready, pending, sending } = useImportSubmit({
		mode,
		value,
		setValue,
		household,
		sourceUrl,
		// False while the sheet plays its exit: whatever is being sent stops then.
		open,
		...(files ? { tray: files } : {}),
		onDone: close,
	})
	const onItsWay = useOnItsWay(pending)
	// A recipe told in the person's own words is not somewhere else to paste again.
	const { requestClose, question } = useDiscardGuards({
		edited: mode === "text" && value.trim() !== "",
		busy: onItsWay && mode === "text",
		onClose: close,
		leaveGuard,
	})
	const type = (next: string) => {
		setValue(next)
		clear()
	}
	const turnInto = (next: ImportMode) => {
		type("")
		files?.clear()
		setMode(next)
	}
	return (
		<InputDrawer
			onOpenChange={(open) => !open && requestClose()}
			size="wide"
			title={copy.title}
			description={staged.length + waiting > 0 ? ATTACHED_PROMPT : copy.prompt}
			action={
				mode === "many" && intake.links.length > 1
					? `Import ${intake.links.length}`
					: importLabel(staged, waiting)
			}
			ready={!empty && !pending && ready}
			onSubmit={() => void submit()}
			above={files ? <StagedFiles files={files} sending={sending} onChange={clear} /> : null}
			fields={
				<InputDrawerField
					key={mode}
					label={copy.label}
					value={value}
					onValueChange={type}
					placeholder={copy.placeholder}
					rows={copy.rows}
					invalid={notice?.kind === "invalid"}
					autoFocus={mode !== opened}
					{...(mode === "link" ? { type: "url", inputMode: "url" } : null)}
				/>
			}
			more={mode === "link" ? <OtherWays files={files} onPick={turnInto} /> : null}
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
