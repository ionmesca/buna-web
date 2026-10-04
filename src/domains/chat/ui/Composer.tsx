// The composer (native AgentComposer; prototype's Ask field): a capsule that grows from one line to
// five, then scrolls. Enter sends, Shift+Enter adds a line (and an IME composition is never cut).
// The trailing slot shows one control by precedence: Stop while a reply streams, Send when there is
// text, else Talk to Buna when voice is available here and no call is up (during a call, Mute is on
// the call's pill, right above). The draft is shared with the "+" field and survives a reload
// (draft.ts).
import {
	type FocusEvent,
	type KeyboardEvent,
	type ReactNode,
	type RefObject,
	useEffect,
	useLayoutEffect,
	useRef,
} from "react"
import { useRunner } from "@/actions"
import { useScreenContextStore } from "@/context"
import { cn } from "@/design-system/cn"
import { IconButton } from "@/design-system/components/IconButton"
import { useVoiceStatus } from "@/domains/voice"
import { sharedChatDraft, useChatDraft } from "../draft"
import { captureChatScope } from "../status"

const MAX_LINES = 5

// The slot's control swaps in from a small, soft icon (motion.md §4.9); reduced motion zeroes the
// scale and blur tokens, leaving a fade. Not on the first frame: the composer simply appears.
const SWAP_IN =
	"transition-[scale,opacity,filter] duration-(--dur-selection) ease-snappy starting:scale-(--icon-scale-from) starting:opacity-0 starting:blur-(--icon-blur-from)"

function Slot({ kind, children }: { kind: string; children: ReactNode }) {
	const settled = useRef(false)
	useEffect(() => {
		settled.current = true
	}, [])
	return (
		<span key={kind} className={cn("grid shrink-0", settled.current && SWAP_IN)}>
			{children}
		</span>
	)
}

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

/** One line to five, then the field scrolls. */
function useAutoGrow(field: RefObject<HTMLTextAreaElement | null>, text: string) {
	// biome-ignore lint/correctness/useExhaustiveDependencies: re-measure whenever the text changes
	useLayoutEffect(() => {
		const el = field.current
		if (!el) return
		const line = Number.parseFloat(getComputedStyle(el).lineHeight) || 22
		const before = el.style.height
		el.style.height = "auto"
		const after = `${Math.min(el.scrollHeight, line * MAX_LINES)}px`
		// Put the old height back and commit it, so growing and shrinking transition from it.
		el.style.height = before || after
		void el.offsetHeight
		el.style.height = after
	}, [field, text])
}

type SlotKind = "stop" | "send" | "voice" | "idle"

/** The one trailing control, by precedence: Stop, Send, Talk to Buna, then Send at rest. */
function slotKind(streaming: boolean, canSend: boolean, voice: boolean): SlotKind {
	if (streaming) return "stop"
	if (canSend) return "send"
	return voice ? "voice" : "idle"
}

function Trailing({ kind, voice, onStop }: { kind: SlotKind; voice?: () => void; onStop(): void }) {
	if (kind === "stop")
		return (
			<Slot kind="stop">
				<IconButton icon="stop" aria-label="Stop response" onClick={onStop} register="chrome" />
			</Slot>
		)
	if (kind === "send")
		return (
			<Slot kind="send">
				<IconButton
					icon="send"
					aria-label="Send"
					type="submit"
					className="bg-action-affirmative text-ink-on-solid"
				/>
			</Slot>
		)
	if (kind === "voice" && voice)
		return (
			<Slot kind="voice">
				<IconButton icon="voice" aria-label="Talk to Buna" onClick={voice} register="chrome" />
			</Slot>
		)
	return (
		<Slot kind="idle">
			<IconButton icon="send" aria-label="Send" type="submit" disabled />
		</Slot>
	)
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

export interface ComposerProps {
	streaming: boolean
	/** Resolves false when the words never reached the thread, so the field gives them back. */
	onSend(message: string): Promise<boolean>
	onStop(): void
	/** After Talk to Buna starts a call (the "+" sheet closes itself). */
	onTalk?(): void
	/** Focus the field on mount (the room and the Ask panel; not the phone sheet's first frame). */
	autoFocus?: boolean
	disabled?: boolean
	/** No capsule of its own: something around it is the capsule (the phone's "+" bar). */
	bare?: boolean
	className?: string
}

export function Composer({
	streaming,
	onSend,
	onStop,
	onTalk,
	autoFocus,
	disabled,
	bare = false,
	className,
}: ComposerProps) {
	const [draft, setDraft] = useChatDraft()
	const field = useRef<HTMLTextAreaElement>(null)
	const voice = useVoiceDoor(onTalk)
	const text = draft.trim()

	const canSend = text !== "" && !disabled
	const kind = slotKind(streaming, canSend, voice !== undefined)
	const slotFocus = useSlotFocus(field, kind)
	useAutoGrow(field, draft)
	// Not the autoFocus attribute: its focus() scrolls every scroller above the field to reach it,
	// and that once lifted the whole desktop frame. The field is already where it belongs.
	useLayoutEffect(() => {
		if (autoFocus) field.current?.focus({ preventScroll: true })
	}, [autoFocus])

	const send = () => {
		if (!text || disabled) return
		setDraft("")
		const stillHere = captureChatScope()
		void Promise.resolve(onSend(text)).then((reached) => {
			// A check refused the words before they were sent: put them back, unless something new
			// was typed meanwhile, or Chat has moved to someone else or another household.
			const draft = sharedChatDraft()
			if (reached === false && stillHere() && draft.get() === "") draft.set(text)
		})
	}
	const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
		if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return
		event.preventDefault()
		send()
	}

	return (
		<form
			{...slotFocus}
			onSubmit={(event) => {
				event.preventDefault()
				send()
			}}
			className={cn(
				"flex items-end gap-xs rounded-[24px] py-1 ps-lg pe-1",
				// The text field's focus treatment (primitives/input.tsx: the global ring plus an inner
				// line), drawn on the capsule rather than the bare field inside it.
				"has-[textarea:focus-visible]:outline-2 has-[textarea:focus-visible]:outline-offset-2 has-[textarea:focus-visible]:outline-focus-ring",
				!bare &&
					"bg-card shadow-hairline has-[textarea:focus-visible]:shadow-[inset_0_0_0_1.5px_var(--color-label-secondary)]",
				className,
			)}
		>
			<textarea
				ref={field}
				rows={1}
				value={draft}
				onChange={(event) => setDraft(event.target.value)}
				onKeyDown={onKeyDown}
				placeholder="Ask Buna"
				aria-label="Ask Buna"
				disabled={disabled}
				enterKeyHint="send"
				className={cn(
					"min-h-(--touch-target) flex-1 resize-none bg-transparent py-[11px] text-body text-label-primary",
					"outline-none placeholder:text-placeholder disabled:opacity-60",
					// Grows and shrinks with the text (native .snappy(Motion.selection)); instant under RM.
					"transition-[height] duration-(--dur-selection) ease-snappy motion-reduce:transition-none",
				)}
			/>
			<Trailing kind={kind} voice={voice} onStop={onStop} />
		</form>
	)
}
