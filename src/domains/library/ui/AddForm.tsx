// The ways a recipe comes in: a field that takes one link or many, and a tile each for photos or a PDF, the
// recipe in words, and asking Buna. What is staged or typed is added from the field's own button.
import { type ClipboardEvent, useRef, useSyncExternalStore } from "react"
import { useRunAction } from "@/actions"
import { cn } from "@/design-system/cn"
import { useDesktopFrame } from "@/design-system/frame"
import { Icon, type IconName } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import { ImportNoticeLine } from "./ImportNotice"
import { useCanAttach, useImportFiles } from "./import-files"
import { useImportSubmit } from "./import-submit"
import { useKeptForm } from "./kept-form"
import { useOpenedHousehold } from "./opened-household"
import { StagedFiles } from "./StagedFiles"

/** What is being added. `open` is false while the sheet leaves: an upload in flight stops then. */
export function useAddForm(open: boolean) {
	const household = useOpenedHousehold()
	const held = useKeptForm(household.id, open)
	const { link: value } = useSyncExternalStore(held.subscribe, held.now)
	const field = useRef<HTMLInputElement>(null)
	const desktop = useDesktopFrame()
	const tray = useImportFiles(held)
	const files = useCanAttach() ? tray : undefined
	const sending = useImportSubmit({
		mode: "link",
		value,
		form: held,
		household,
		open,
		...(files ? { tray: files } : {}),
		onDone: () => {
			// Ready for the next link; on a phone the keyboard goes, for it covers what just came in.
			if (desktop) field.current?.focus()
			else field.current?.blur()
		},
	})
	const type = (link: string) => held.set({ link, notice: undefined })
	return {
		...sending,
		value,
		type,
		files,
		field,
		/** Photos for a post that hid its recipe, with its link. */
		...(files
			? {
					photosFor: (url?: string) => {
						// Its photos go with the first link in the field; what was there waits behind it.
						if (url) type([url, value.trim()].filter(Boolean).join(" "))
						files.pick()
					},
				}
			: {}),
	}
}
export type AddFormState = ReturnType<typeof useAddForm>

/** One line holds no line breaks: a list of links pasted into it would run together. */
function pasteInOneLine(event: ClipboardEvent<HTMLInputElement>, type: (next: string) => void) {
	const text = event.clipboardData.getData("text")
	if (!/\S\s*[\r\n]\s*\S/.test(text)) return
	event.preventDefault()
	const field = event.currentTarget
	const { selectionStart, selectionEnd } = field
	field.setRangeText(
		` ${text.replace(/\s+/g, " ")} `,
		selectionStart ?? 0,
		selectionEnd ?? 0,
		"end",
	)
	type(field.value.trimStart())
}

function LinkField({ form }: { form: AddFormState }) {
	const { value, type, notice, intake, empty, ready, pending, files } = form
	const something = !empty || Boolean(files?.waiting)
	const many = !files?.items.length && intake.links.length > 1
	return (
		<label
			className={cn(
				"flex h-15 cursor-text items-center gap-md rounded-capsule bg-muted pr-2 pl-xl text-label-secondary desktop:h-13 desktop:pl-lg",
				"transition-[box-shadow] duration-(--dur-hover) ease-out",
				"has-[input:focus-visible]:shadow-[inset_0_0_0_1.5px_var(--color-label-secondary)]",
				"has-aria-invalid:shadow-[inset_0_0_0_1.5px_var(--color-status-error)]",
			)}
		>
			<Icon name="link" size="md" />
			<input
				ref={form.field}
				aria-label="Paste a link"
				placeholder="Paste a link"
				value={value}
				onChange={(event) => type(event.target.value)}
				onPaste={(event) => pasteInOneLine(event, type)}
				aria-invalid={notice?.kind === "invalid" || undefined}
				inputMode="url"
				enterKeyHint="go"
				autoCapitalize="off"
				autoCorrect="off"
				autoComplete="off"
				spellCheck={false}
				className="min-w-0 flex-1 self-stretch bg-transparent text-body text-label-primary outline-hidden placeholder:text-placeholder"
			/>
			{something ? (
				<Button type="submit" variant="affirmative" disabled={!ready || pending}>
					{many ? `Add ${intake.links.length}` : "Add"}
				</Button>
			) : null}
		</label>
	)
}

interface WayProps {
	icon: IconName
	label: string
	disabled?: boolean
	onPress(): void
}

function Way({ icon, label, disabled, onPress }: WayProps) {
	return (
		<button
			type="button"
			disabled={disabled}
			onClick={onPress}
			className={cn(
				"press-scale relative isolate flex h-26 min-w-0 flex-col items-center justify-center gap-sm rounded-card bg-muted text-row-title text-label-primary desktop:h-21",
				"after:absolute after:inset-0 after:-z-10 after:rounded-[inherit] after:transition-[background-color] after:duration-(--dur-hover) after:ease-out hover:after:bg-fill-hover disabled:pointer-events-none disabled:opacity-40",
			)}
		>
			<Icon name={icon} size="lg" className="text-label-secondary" />
			{label}
		</button>
	)
}

export function AddForm({ form, onWrite }: { form: AddFormState; onWrite(): void }) {
	const { files, empty, pending } = form
	const ask = useRunAction("open_ask")
	return (
		<form
			noValidate
			onSubmit={(event) => {
				event.preventDefault()
				if (!empty && !pending) void form.submit()
			}}
			className="flex flex-col gap-md"
		>
			{files?.field}
			{files ? <StagedFiles files={files} sending={form.sending} onChange={form.clear} /> : null}
			<LinkField form={form} />
			<ImportNoticeLine notice={form.notice} />
			<div className="grid auto-cols-fr grid-flow-col gap-sm">
				{files ? (
					<Way icon="camera" label="Photo" disabled={form.sending} onPress={files.pick} />
				) : null}
				<Way icon="edit" label="Write it" onPress={onWrite} />
				<Way icon="chatDots" label="Ask Buna" onPress={() => void ask.run({ open: true })} />
			</div>
		</form>
	)
}
