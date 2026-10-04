// Bringing recipes in (native ImportLinkView, BulkImportView and the "tell it to me" door): one link,
// many links at once, or the recipe told as text. Each link becomes its own import; a link the
// Library already has says so and offers the recipe. The cards in the grid take it from there.
import { type FormEvent, useId, useState } from "react"
import { useRunAction } from "@/actions"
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
import { MAX_LINKS_AT_ONCE, splitIntake } from "../browse"
import { ActionLink, recipeHref } from "./ActionLink"

export type ImportMode = "link" | "many" | "text" | "caption"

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
		<Drawer open={open} onOpenChange={onOpenChange}>
			<DrawerContent>
				{open ? (
					<SwitchingForm mode={mode} sourceUrl={sourceUrl} onDone={() => onOpenChange(false)} />
				) : null}
			</DrawerContent>
		</Drawer>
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
	return (
		<>
			<ImportForm key={current} mode={current} sourceUrl={sourceUrl} onDone={onDone} />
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

type Notice = { kind: "invalid" } | { kind: "exists"; recipeId: string }

/** Runs the import(s) for what was pasted; says when a link is not one or is already saved. */
function useImportSubmit(mode: ImportMode, value: string, onDone: () => void, sourceUrl?: string) {
	const [notice, setNotice] = useState<Notice | null>(null)
	const importRecipe = useRunAction("import_recipe")
	const intake = splitIntake(value)
	const told = mode === "text" || mode === "caption"
	const empty = told ? !intake.text && intake.links.length === 0 : !value.trim()
	const submit = async (event: FormEvent) => {
		event.preventDefault()
		if (empty || importRecipe.pending) return
		if (told) {
			const result = await importRecipe.run({
				preExtractedText: value.trim(),
				...(sourceUrl ? { url: sourceUrl } : {}),
			})
			if (result.ok) onDone()
			return
		}
		if (intake.links.length === 0) return setNotice({ kind: "invalid" })
		const links = mode === "link" ? intake.links.slice(0, 1) : intake.links
		for (const url of links) {
			const result = await importRecipe.run({ url })
			const data = result.ok ? (result.data as { outcome?: string; recipeId?: string }) : undefined
			if (mode === "link" && data?.outcome === "exists" && data.recipeId)
				return setNotice({ kind: "exists", recipeId: data.recipeId })
			if (mode === "link" && !result.ok) return
		}
		onDone()
	}
	return {
		notice,
		clear: () => setNotice(null),
		submit,
		empty,
		intake,
		pending: importRecipe.pending,
	}
}

function NoticeLine({ notice }: { notice: Notice | null }) {
	return (
		<>
			{notice?.kind === "invalid" ? (
				<p role="alert" className="px-xs text-subtitle text-error-ink">
					That doesn't look like a link. Paste a recipe URL.
				</p>
			) : null}
			{notice?.kind === "exists" ? (
				<p role="status" className="flex items-center justify-between gap-sm px-xs text-subtitle">
					Already in your Library.
					<ActionLink
						href={recipeHref(notice.recipeId)}
						action="open_recipe"
						input={{ recipeId: notice.recipeId }}
						className="text-subtitle-strong underline"
					>
						See recipe
					</ActionLink>
				</p>
			) : null}
		</>
	)
}

function ImportForm({
	mode,
	sourceUrl,
	onDone,
}: {
	mode: ImportMode
	sourceUrl?: string
	onDone(): void
}) {
	const id = useId()
	const copy = COPY[mode]
	const [value, setValue] = useState("")
	const { notice, clear, submit, empty, intake, pending } = useImportSubmit(
		mode,
		value,
		onDone,
		sourceUrl,
	)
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
			<NoticeLine notice={notice} />
			<Button type="submit" variant="affirmative" disabled={empty || pending}>
				{mode === "many" && intake.links.length > 1 ? `Import ${intake.links.length}` : "Import"}
			</Button>
		</form>
	)
}
