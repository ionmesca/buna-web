// Bringing recipes in (native ImportLinkView, BulkImportView and the "tell it to me" door): one link,
// photos or a PDF (with the link if there is one), many links at once, or the recipe told as text,
// for the household the sheet opened in. Each link
// becomes its own import; a link the Library already has says so and offers the recipe; links the
// backend refused stay in the field with why. The cards in the grid take it from there.
import { useState } from "react"
import { InputDrawer, InputDrawerField } from "@/design-system/components/InputDrawer"
import { HoldOpen } from "@/design-system/presence"
import { Button } from "@/design-system/primitives/button"
import { importLabel } from "../attachments"
import { MAX_LINKS_AT_ONCE } from "../browse"
import { ImportNoticeLine } from "./ImportNotice"
import { type ImportFilesTray, useCanAttach, useImportFiles } from "./import-files"
import { type ImportMode, useImportSubmit } from "./import-submit"
import { useOpenedHousehold } from "./opened-household"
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
		prompt: "Paste a link from Instagram, TikTok, YouTube, or any recipe site.",
		label: "Link",
		placeholder: "https://…",
	},
	many: {
		title: "Paste many at once",
		prompt: `One link per line, up to ${MAX_LINKS_AT_ONCE}. Each one imports on its own.`,
		label: "Links",
		rows: 5,
		placeholder: "https://…",
	},
	caption: {
		title: "Paste the caption",
		prompt: "Open the post, copy its caption, and paste it here. The recipe is usually all there.",
		label: "The caption",
		rows: 8,
		placeholder: "The caption…",
	},
	text: {
		title: "Tell it to me",
		prompt: "Paste or type the recipe: its name, what goes in, and how to make it.",
		label: "The recipe",
		rows: 8,
		placeholder: "Grandma's lentil soup…",
	},
}

export interface ImportSheetProps {
	open: boolean
	mode: ImportMode
	/** Caption mode: the post the caption belongs to. */
	sourceUrl?: string
	onOpenChange(open: boolean): void
}

export function ImportSheet({ open, mode, sourceUrl, onOpenChange }: ImportSheetProps) {
	return (
		<HoldOpen value={open && { mode, sourceUrl }}>
			{(form) => <ImportForm {...form} open={open} onOpenChange={onOpenChange} />}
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
			{files?.items.length === 0 ? (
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
function useTray(mode: ImportMode): ImportFilesTray | undefined {
	const files = useImportFiles()
	return useCanAttach() && mode === "link" ? files : undefined
}

function ImportForm({ mode: opened, sourceUrl, open, onOpenChange }: ImportSheetProps) {
	// The link sheet can turn into the many-links one or the told-recipe one.
	const [mode, setMode] = useState(opened)
	// Fixed for the sheet's whole life, across its link, many-links and told forms.
	const household = useOpenedHousehold()
	const files = useTray(mode)
	const staged = files?.items ?? []
	const copy = COPY[mode]
	const [value, setValue] = useState("")
	const { notice, clear, submit, empty, intake, ready, pending } = useImportSubmit({
		mode,
		value,
		setValue,
		household,
		sourceUrl,
		// False while the sheet plays its exit: whatever is being sent stops then.
		open,
		...(files ? { tray: files } : {}),
		onDone: () => onOpenChange(false),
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
			onOpenChange={onOpenChange}
			size="wide"
			title={copy.title}
			description={staged.length > 0 ? ATTACHED_PROMPT : copy.prompt}
			action={
				mode === "many" && intake.links.length > 1
					? `Import ${intake.links.length}`
					: importLabel(staged)
			}
			ready={!empty && !pending && ready}
			onSubmit={() => void submit()}
			above={files ? <StagedFiles files={files} locked={pending} onChange={clear} /> : null}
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
		</InputDrawer>
	)
}
