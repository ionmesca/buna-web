// The composer (native AgentComposer; prototype's Ask field): a capsule that grows from one line to
// five, then scrolls. Enter sends, Shift+Enter adds a line (and an IME composition is never cut).
// The trailing slot shows one control by precedence: Stop while a reply streams, Send when there is
// text, else Talk to Buna when voice is available here and no call is up (during a call, Mute is on
// the call's pill, right above; ComposerSlot.tsx). The draft is shared with the "+" field and
// survives a reload (draft.ts). So is a staged photo, for as long as the page is open
// (ComposerPhoto.tsx).
import { useRef } from "react"
import { cn } from "@/design-system/cn"
import { type ChatDraft, sharedChatDraft, useChatDraft } from "../draft"
import { AttachMenu, PhotoGlyph, StagedPhoto, usePhotoPicker, usePhotoTray } from "./ComposerPhoto"
import { slotKind, Trailing } from "./ComposerSlot"
import { useFocusInPlace, useSend, useSlotFocus, useTabbed, useVoiceDoor } from "./composer-hooks"
import { useAutoGrow } from "./use-auto-grow"

const FIELD = cn(
	"min-h-(--touch-target) flex-1 resize-none bg-transparent py-[11px] text-body text-label-primary",
	"outline-hidden placeholder:text-placeholder disabled:opacity-60",
	"placeholder-shown:overflow-hidden placeholder-shown:whitespace-nowrap",
	// Past five lines, the ones above and below fade in the field's own air instead of being cut.
	"[mask-image:linear-gradient(transparent,black_11px,black_calc(100%-11px),transparent)]",
	// Grows and shrinks with the text (native .snappy(Motion.selection)); instant under RM.
	"transition-[height] duration-(--dur-selection) ease-snappy motion-reduce:transition-none",
)

/** The capsule wears a hairline and no ring (native's pill): the caret says where typing goes. Only
 *  the Tab key, which has to show where it landed, draws the text field's focus line on it. */
const CAPSULE =
	"bg-card shadow-hairline transition-[box-shadow] duration-(--dur-color) ease-out data-tabbed:shadow-[inset_0_0_0_1.5px_var(--color-label-secondary)]"

/** In the phone bar's row the capsule is the bar's own glass and height. It starts beside the rooms
 *  button and runs edge to edge while its field has focus (shell.css says where the row starts). */
const BAR = cn(
	"material-chrome ms-(--chat-row-start,0px) rounded-[calc(var(--chrome-height)/2)] p-[calc((var(--chrome-height)-var(--touch-target))/2)] [box-shadow:var(--shadow-bar),var(--shadow-hairline),var(--shadow-top-light)] has-[textarea:focus]:ms-0",
	"transition-[margin,opacity,visibility] duration-(--dur-snappy-selection) ease-snappy motion-reduce:transition-opacity starting:opacity-0",
	"data-tabbed:[box-shadow:var(--shadow-bar),var(--shadow-hairline),var(--shadow-top-light),inset_0_0_0_1.5px_var(--color-label-secondary)]",
)

export interface ComposerProps {
	streaming: boolean
	/**
	 * Resolves false when the words never reached the thread, so the field gives them back.
	 * `photoId`: the staged photo goes with them.
	 */
	onSend(message: string, photoId?: string): Promise<boolean>
	onStop(): void
	/** After Talk to Buna starts a call (the "+" sheet closes itself). */
	onTalk?(): void
	/** Focus the field on mount (a desktop's room and Ask panel), except on a finger's screen; another
	 *  number asks for it again. */
	autoFocus?: boolean | number
	disabled?: boolean
	/** The phone's Chat room: the capsule stands in the tab bar's row, which is too short for the
	 *  longer words about a photo. */
	inBar?: boolean
	/** No capsule of its own: something around it is the capsule (the phone's "+" bar). */
	bare?: boolean
	/**
	 * "menu": the capsule's + and the staged photo above it (Chat and Ask). "glyph": a photo glyph
	 * that stages a photo for Chat and calls `onPhotoChosen` (the "+" sheet, whose send is words only),
	 * also when the photo was refused, so Ask opens where the line saying why is.
	 */
	photoDoor?: "menu" | "glyph"
	onPhotoChosen?(): void
	/** In Cook: what it asks about, in its own draft, with a camera; a call would not know the step. */
	here?: { ask: string; draft: ChatDraft }
	className?: string
}

export function Composer({
	streaming,
	onSend,
	onStop,
	onTalk,
	autoFocus,
	disabled,
	inBar = false,
	bare = false,
	photoDoor = "menu",
	onPhotoChosen,
	here,
	className,
}: ComposerProps) {
	const words = here?.draft ?? sharedChatDraft()
	const [draft, setDraft] = useChatDraft(words)
	const tray = usePhotoTray()
	const picker = usePhotoPicker(onPhotoChosen)
	const menu = photoDoor === "menu"
	// Words are always asked with a photo: it is something to look at, never an instruction.
	const photoId = menu ? tray.photo?.id : undefined
	const field = useRef<HTMLTextAreaElement>(null)
	const voice = useVoiceDoor(!here, onTalk)
	const text = draft.trim()
	const canSend = text !== "" && !disabled
	const kind = slotKind(streaming, canSend, voice !== undefined)
	const slotFocus = useSlotFocus(field, kind)
	useAutoGrow(field, draft)
	useFocusInPlace(field, { inBar, wanted: autoFocus })
	const [tabbed, tabKey] = useTabbed()
	const ask = here?.ask ?? "Ask Buna"

	const { send, onKeyDown } = useSend(words, canSend, () => {
		setDraft("")
		return { text, reached: onSend(text, photoId) }
	})

	const form = (
		<form
			{...slotFocus}
			data-tabbed={tabbed || undefined}
			onSubmit={(event) => {
				event.preventDefault()
				send()
			}}
			className={cn(
				"flex items-end gap-xs rounded-[26px] py-1 pe-1",
				menu ? "ps-1" : "ps-lg",
				!bare && (inBar ? BAR : CAPSULE),
				!menu && className,
			)}
		>
			{picker.field}
			{here ? <PhotoGlyph pick={picker.pick} icon="camera" /> : null}
			{menu && !here ? <AttachMenu pick={picker.pick} disabled={disabled} /> : null}
			<textarea
				ref={field}
				rows={1}
				value={draft}
				onChange={(event) => setDraft(event.target.value)}
				onKeyDown={onKeyDown}
				{...tabKey}
				placeholder={photoId && !inBar ? "Ask about the photo" : ask}
				aria-label={ask}
				disabled={disabled}
				enterKeyHint="send"
				className={FIELD}
			/>
			{menu ? null : <PhotoGlyph pick={picker.pick} />}
			<Trailing kind={kind} voice={voice} onStop={onStop} />
		</form>
	)
	if (!menu) return form
	return (
		<div className={cn("flex flex-col", className)}>
			<StagedPhoto tray={tray} pick={picker.pick} />
			{form}
		</div>
	)
}
