// Bringing recipes in (native ImportLinkView, BulkImportView and the "tell it to me" door): one link,
// photos or a PDF (with the link if there is one), many links at once, or the recipe told as text,
// for the household the sheet opened in. Each link
// becomes its own import; a link the Library already has says so and offers the recipe; links the
// backend refused stay in the field with why. The cards in the grid take it from there.
import { useId, useState } from "react"
import { useBackend } from "@/backend"
import { AttachmentStrip } from "@/design-system/components/AttachmentStrip"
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
import { canAddMore, importLabel } from "../attachments"
import { MAX_LINKS_AT_ONCE } from "../browse"
import { ImportNoticeLine } from "./ImportNotice"
import { type ImportFilesTray, useImportFiles } from "./import-files"
import { type ImportMode, useImportSubmit } from "./import-submit"
import { type OpenedHousehold, useOpenedHousehold } from "./opened-household"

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
						<SwitchingForm {...form} onDone={() => onOpenChange(false)} />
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
	onDone,
}: {
	mode: ImportMode
	sourceUrl?: string
	onDone(): void
}) {
	const [current, setCurrent] = useState(mode)
	// Fixed for the sheet's whole life, across its link, many-links and told forms.
	const household = useOpenedHousehold()
	// Photos and a PDF ride with the link form only; Import offers none where they can't be sent.
	const files = useImportFiles()
	const attachable = useBackend().importFiles !== undefined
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

/** The staged photos or PDF above the field, and the one line about the file just refused. */
function StagedFiles({ files }: { files: ImportFilesTray }) {
	if (files.items.length === 0 && !files.note) return null
	return (
		<div className="flex flex-col gap-xs">
			{files.items.length > 0 ? (
				<AttachmentStrip
					items={files.items.map((item) =>
						item.kind === "document"
							? { id: item.id, document: true as const, ...(item.name ? { name: item.name } : {}) }
							: { id: item.id, src: item.preview ?? "" },
					)}
					onRemove={files.remove}
					{...(canAddMore(files.items)
						? { add: { label: "Attach another", onAdd: files.pick } }
						: {})}
				/>
			) : null}
			<p role="status" className="px-xs text-caption text-label-secondary text-pretty">
				{files.note}
			</p>
		</div>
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
	files,
	onDone,
}: {
	mode: ImportMode
	sourceUrl?: string
	household: OpenedHousehold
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
		files: staged,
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
			{files ? <StagedFiles files={files} /> : null}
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
