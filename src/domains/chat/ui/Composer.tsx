// The composer (native AgentComposer; prototype's Ask field): a capsule that grows from one line to
// five, then scrolls. Enter sends, Shift+Enter adds a line (and an IME composition is never cut).
// The trailing slot shows one control by precedence: Stop while a reply streams, Send when there is
// text, else Talk to Buna when voice is available here and no call is up (during a call, Mute is on
// the call's pill, right above; ComposerSlot.tsx). The draft is shared with the "+" field and
// survives a reload (draft.ts). So is a staged photo, for as long as the page is open
// (ComposerPhoto.tsx).
import {
	type FocusEvent,
	type KeyboardEvent,
	type RefObject,
	useLayoutEffect,
	useRef,
	useState,
} from "react"
import { useRunner } from "@/actions"
import { useScreenContextStore } from "@/context"
import { cn } from "@/design-system/cn"
import { focusInPlace, useKeyboardInPlace } from "@/design-system/primitives/sheet-keyboard"
import { useVoiceStatus } from "@/domains/voice"
import { sharedChatDraft, useChatDraft } from "../draft"
import { captureChatScope } from "../status"
import { AttachMenu, PhotoGlyph, StagedPhoto, usePhotoPicker, usePhotoTray } from "./ComposerPhoto"
import { type SlotKind, slotKind, Trailing } from "./ComposerSlot"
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

/** A finger's screen: focus there raises the keyboard, so the field waits to be asked. */
const touchFirst = () => window.matchMedia("(pointer: coarse)").matches

/**
 * Voice is S9's: offered only when its action is registered and available on this page, and no call
 * is up. `onTalk` runs once the call is asked for (the "+" sheet closes, as native's does).
 */
function useVoiceDoor(onTalk?: () => void): (() => void) | undefined {
	const runner = useRunner()
	const screen = useScreenContextStore()
	const call = useVoiceStatus()
	const def = runner.registry.get("talk_to_buna")
	if (call.state !== "idle" || !def || (def.available && !def.available({ screen })))
		return undefined
	return () => {
		void runner.run("talk_to_buna", {}, { source: "pointer" })
		onTalk?.()
	}
}

/**
 * The slot's control is replaced when its kind changes, and a removed button takes keyboard focus
 * with it. When the keyboard had the slot, focus comes back to the field (to type the next
 * message). A tap or a click is left alone, so a phone never opens its keyboard on its own.
 */
function useSlotFocus(field: RefObject<HTMLTextAreaElement | null>, kind: SlotKind) {
	const onSlot = useRef(false)
	// biome-ignore lint/correctness/useExhaustiveDependencies: runs after each swap of the slot
	useLayoutEffect(() => {
		const el = field.current
		if (!onSlot.current || !el) return
		onSlot.current = false
		if (!el.form?.contains(document.activeElement)) el.focus({ preventScroll: true })
	}, [field, kind])
	return {
		// A removed element fires no blur, so a focused control that left still counts as "on".
		onFocus: (event: FocusEvent<HTMLFormElement>) => {
			const target: Element = event.target
			onSlot.current = target !== field.current && target.matches(":focus-visible")
		},
		onBlur: (event: FocusEvent<HTMLFormElement>) => {
			if (!event.currentTarget.contains(event.relatedTarget)) onSlot.current = false
		},
	}
}

/** Whether the Tab key brought the focus: it lets go inside the field it went to. */
function useTabbed() {
	const [tabbed, setTabbed] = useState(false)
	const handlers = {
		onKeyUp: (event: KeyboardEvent) => event.key === "Tab" && setTabbed(true),
		onBlur: () => setTabbed(false),
	}
	return [tabbed, handlers] as const
}

/**
 * Enter sends, Shift+Enter adds a line, and an IME composition is never cut. `take` clears the
 * field and sends; words a check refused before they left come back, unless something new was
 * typed meanwhile, or Chat has moved to someone else or another household.
 */
function useSend(canSend: boolean, take: () => { text: string; reached: Promise<boolean> }) {
	const send = () => {
		if (!canSend) return
		const stillHere = captureChatScope()
		const { text, reached } = take()
		void Promise.resolve(reached).then((ok) => {
			const draft = sharedChatDraft()
			if (ok === false && stillHere() && draft.get() === "") draft.set(text)
		})
	}
	const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
		if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return
		event.preventDefault()
		send()
	}
	return { send, onKeyDown }
}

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
	/** Focus the field on mount (a desktop's room and Ask panel), except on a finger's screen. */
	autoFocus?: boolean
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
	className,
}: ComposerProps) {
	const [draft, setDraft] = useChatDraft()
	const tray = usePhotoTray()
	const picker = usePhotoPicker(onPhotoChosen)
	const menu = photoDoor === "menu"
	// Words are always asked with a photo: it is something to look at, never an instruction.
	const photoId = menu ? tray.photo?.id : undefined
	const field = useRef<HTMLTextAreaElement>(null)
	useKeyboardInPlace(field, inBar)
	const voice = useVoiceDoor(onTalk)
	const text = draft.trim()
	const canSend = text !== "" && !disabled
	const kind = slotKind(streaming, canSend, voice !== undefined)
	const slotFocus = useSlotFocus(field, kind)
	useAutoGrow(field, draft)
	// Not the autoFocus attribute: its focus() once lifted the whole desktop frame.
	useLayoutEffect(() => {
		if (autoFocus && !touchFirst()) focusInPlace(field.current)
	}, [autoFocus])
	const [tabbed, tabKey] = useTabbed()

	const { send, onKeyDown } = useSend(canSend, () => {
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
			{menu ? <AttachMenu pick={picker.pick} disabled={disabled} /> : null}
			<textarea
				ref={field}
				rows={1}
				value={draft}
				onChange={(event) => setDraft(event.target.value)}
				onKeyDown={onKeyDown}
				{...tabKey}
				placeholder={photoId && !inBar ? "Ask about the photo" : "Ask Buna"}
				aria-label="Ask Buna"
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
