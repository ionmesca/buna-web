// Bringing recipes in (native ImportLinkView, BulkImportView and the "tell it to me" door): one link,
// photos or a PDF (with the link if there is one), many links at once, or the recipe told as text,
// for the household the sheet opened in. Each link
// becomes its own import; a link the Library already has says so and offers the recipe; links the
// backend refused stay in the field with why. The cards in the grid take it from there.
import { useId, useState } from "react"
import { HoldOpen } from "@/design-system/presence"
import { Button } from "@/design-system/primitives/button"
import {
	Drawer,
	DrawerContent,
	DrawerDescription,
	DrawerHeader,
	DrawerTitle,
} from "@/design-system/primitives/drawer"
import { Input } from "@/design-system/primitives/input"
import { Textarea } from "@/design-system/primitives/textarea"
import { importLabel } from "../attachments"
import { MAX_LINKS_AT_ONCE } from "../browse"
import { ImportNoticeLine } from "./ImportNotice"
import { type ImportFilesTray, useCanAttach, useImportFiles } from "./import-files"
import { type ImportMode, useImportSubmit } from "./import-submit"
import { type OpenedHousehold, useOpenedHousehold } from "./opened-household"
import { StagedFiles } from "./StagedFiles"

export type { ImportMode } from "./import-submit"

const COPY: Record<ImportMode, { title: string; prompt: string; placeholder: string }> = {
	link: {
		title: "Import recipe",
		prompt: "Paste a link from Instagram, TikTok, YouTube, or any recipe site.",
		placeholder: "https://…",
	},
	many: {
		title: "Paste many at once",
		prompt: `One link per line, up to ${MAX_LINKS_AT_ONCE}. Each one imports on its own.`,
		placeholder: "https://…",
	},
	caption: {
		title: "Paste the caption",
		prompt: "Open the post, copy its caption, and paste it here. The recipe is usually all there.",
		placeholder: "The caption…",
	},
	text: {
		title: "Tell it to me",
		prompt: "Paste or type the recipe: its name, what goes in, and how to make it.",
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
			{(form) => (
				<Drawer open onOpenChange={onOpenChange}>
					<DrawerContent>
						<SwitchingForm {...form} open={open} onDone={() => onOpenChange(false)} />
					</DrawerContent>
				</Drawer>
			)}
		</HoldOpen>
	)
}

/** The link sheet can turn into the many-links one or the told-recipe one. */
function SwitchingForm({
	mode,
	sourceUrl,
	open,
	onDone,
}: {
	mode: ImportMode
	sourceUrl?: string
	/** False while the sheet plays its exit: whatever is being sent stops then. */
	open: boolean
	onDone(): void
}) {
	const [current, setCurrent] = useState(mode)
	// Fixed for the sheet's whole life, across its link, many-links and told forms.
	const household = useOpenedHousehold()
	// Photos and a PDF ride with the link form only; Import offers none where they can't be sent.
	const files = useImportFiles()
	const attachable = useCanAttach()
	const switchTo = (next: ImportMode) => {
		files.clear()
		setCurrent(next)
	}
	return (
		<>
			<ImportForm
				key={current}
				mode={current}
				sourceUrl={sourceUrl}
				household={household}
				open={open}
				{...(current === "link" && attachable ? { files } : {})}
				onDone={onDone}
			/>
			{current === "link" ? (
				<div className="flex flex-col">
					{files.field}
					{attachable && files.items.length === 0 ? (
						<Button variant="quiet" onClick={files.pick}>
							Snap or attach
						</Button>
					) : null}
					<Button variant="quiet" onClick={() => switchTo("many")}>
						Paste many at once
					</Button>
					<Button variant="quiet" onClick={() => switchTo("text")}>
						No link? Tell it to me
					</Button>
				</div>
			) : null}
		</>
	)
}

/** What the field is called for a screen reader. */
const FIELD_NAME: Record<ImportMode, string> = {
	text: "The recipe",
	caption: "The caption",
	many: "Links",
	link: "Link",
}

const ATTACHED_PROMPT = "Buna reads what you attached. Add the link too if you have one."

function ImportForm({
	mode,
	sourceUrl,
	household,
	open,
	files,
	onDone,
}: {
	mode: ImportMode
	sourceUrl?: string
	household: OpenedHousehold
	open: boolean
	files?: ImportFilesTray
	onDone(): void
}) {
	const id = useId()
	const copy = COPY[mode]
	const [value, setValue] = useState("")
	const staged = files?.items ?? []
	const { notice, clear, submit, empty, intake, ready, pending } = useImportSubmit({
		mode,
		value,
		setValue,
		household,
		sourceUrl,
		open,
		...(files ? { tray: files } : {}),
		onDone,
	})
	const field = {
		id,
		value,
		placeholder: copy.placeholder,
		"aria-invalid": notice?.kind === "invalid" ? true : undefined,
		"aria-describedby": `${id}-prompt`,
	}
	return (
		<form noValidate onSubmit={submit} className="flex flex-col gap-lg">
			<DrawerHeader>
				<DrawerTitle>{copy.title}</DrawerTitle>
				<DrawerDescription id={`${id}-prompt`}>
					{staged.length > 0 ? ATTACHED_PROMPT : copy.prompt}
				</DrawerDescription>
			</DrawerHeader>
			{files ? <StagedFiles files={files} locked={pending} onChange={clear} /> : null}
			<label htmlFor={id} className="sr-only">
				{FIELD_NAME[mode]}
			</label>
			{mode === "link" ? (
				<Input
					{...field}
					type="url"
					inputMode="url"
					autoFocus
					onValueChange={(next) => {
						setValue(next)
						clear()
					}}
				/>
			) : (
				<Textarea
					{...field}
					autoFocus
					rows={mode === "many" ? 5 : 8}
					onChange={(event) => {
						setValue(event.target.value)
						clear()
					}}
				/>
			)}
			<ImportNoticeLine notice={notice} />
			<Button type="submit" variant="affirmative" disabled={empty || pending || !ready}>
				{mode === "many" && intake.links.length > 1
					? `Import ${intake.links.length}`
					: importLabel(staged)}
			</Button>
		</form>
	)
}
