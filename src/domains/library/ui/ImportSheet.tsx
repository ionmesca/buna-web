// Bringing recipes in (native ImportLinkView, BulkImportView and the "tell it to me" door): one link,
// many links at once, or the recipe told as text, for the household the sheet opened in. Each link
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
import { MAX_LINKS_AT_ONCE } from "../browse"
import { ImportNoticeLine } from "./ImportNotice"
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
	return (
		<>
			<ImportForm
				key={current}
				mode={current}
				sourceUrl={sourceUrl}
				household={household}
				onDone={onDone}
			/>
			{current === "link" ? (
				<div className="flex flex-col">
					<Button variant="quiet" onClick={() => setCurrent("many")}>
						Paste many at once
					</Button>
					<Button variant="quiet" onClick={() => setCurrent("text")}>
						No link? Tell it to me
					</Button>
				</div>
			) : null}
		</>
	)
}

function ImportForm({
	mode,
	sourceUrl,
	household,
	onDone,
}: {
	mode: ImportMode
	sourceUrl?: string
	household: OpenedHousehold
	onDone(): void
}) {
	const id = useId()
	const copy = COPY[mode]
	const [value, setValue] = useState("")
	const { notice, clear, submit, empty, intake, ready, pending } = useImportSubmit({
		mode,
		value,
		setValue,
		household,
		sourceUrl,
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
				<DrawerDescription id={`${id}-prompt`}>{copy.prompt}</DrawerDescription>
			</DrawerHeader>
			<label htmlFor={id} className="sr-only">
				{mode === "text"
					? "The recipe"
					: mode === "caption"
						? "The caption"
						: mode === "many"
							? "Links"
							: "Link"}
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
				{mode === "many" && intake.links.length > 1 ? `Import ${intake.links.length}` : "Import"}
			</Button>
		</form>
	)
}
