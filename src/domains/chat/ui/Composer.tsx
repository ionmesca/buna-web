// The composer (native AgentComposer; prototype's Ask field): a capsule that grows from one line to
// five, then scrolls. Enter sends, Shift+Enter adds a line (and an IME composition is never cut).
// The trailing slot shows one control by precedence: Stop while a reply streams, Send when there is
// text, else Talk to Buna when voice is available here. The draft is shared with the "+" field and
// survives a reload (draft.ts).
import { type KeyboardEvent, useLayoutEffect, useRef } from "react"
import { useRunner } from "@/actions"
import { useScreenContextStore } from "@/context"
import { cn } from "@/design-system/cn"
import { IconButton } from "@/design-system/components/IconButton"
import { useChatDraft } from "../draft"

const MAX_LINES = 5

/** Voice is S9's: offered only when its action is registered and available on this page. */
function useVoiceDoor(): (() => void) | undefined {
	const runner = useRunner()
	const screen = useScreenContextStore()
	const def = runner.registry.get("talk_to_buna")
	if (!def || (def.available && !def.available({ screen }))) return undefined
	return () => void runner.run("talk_to_buna", {}, { source: "pointer" })
}

export interface ComposerProps {
	streaming: boolean
	onSend(message: string): void
	onStop(): void
	/** Focus the field on mount (the room and the Ask panel; not the phone sheet's first frame). */
	autoFocus?: boolean
	disabled?: boolean
	className?: string
}

export function Composer({
	streaming,
	onSend,
	onStop,
	autoFocus,
	disabled,
	className,
}: ComposerProps) {
	const [draft, setDraft] = useChatDraft()
	const field = useRef<HTMLTextAreaElement>(null)
	const voice = useVoiceDoor()
	const text = draft.trim()

	// biome-ignore lint/correctness/useExhaustiveDependencies: re-measure whenever the text changes
	useLayoutEffect(() => {
		const el = field.current
		if (!el) return
		const line = Number.parseFloat(getComputedStyle(el).lineHeight) || 22
		el.style.height = "auto"
		el.style.height = `${Math.min(el.scrollHeight, line * MAX_LINES)}px`
	}, [draft])

	const send = () => {
		if (!text || disabled) return
		onSend(text)
		setDraft("")
	}
	const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
		if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return
		event.preventDefault()
		send()
	}

	return (
		<form
			onSubmit={(event) => {
				event.preventDefault()
				send()
			}}
			className={cn(
				"flex items-end gap-xs rounded-[24px] bg-card py-1 ps-lg pe-1 shadow-hairline",
				"focus-within:shadow-[var(--shadow-hairline),0_0_0_2px_var(--color-focus-ring)]",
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
				// biome-ignore lint/a11y/noAutofocus: the room and the panel exist to be typed into
				autoFocus={autoFocus}
				disabled={disabled}
				enterKeyHint="send"
				className={cn(
					"min-h-(--touch-target) flex-1 resize-none bg-transparent py-[11px] text-body text-label-primary",
					"outline-none placeholder:text-placeholder disabled:opacity-60",
				)}
			/>
			{streaming ? (
				<IconButton icon="stop" aria-label="Stop response" onClick={onStop} register="chrome" />
			) : text ? (
				<IconButton
					icon="send"
					aria-label="Send"
					type="submit"
					disabled={disabled}
					className="bg-action-affirmative text-ink-on-solid"
				/>
			) : voice ? (
				<IconButton icon="voice" aria-label="Talk to Buna" onClick={voice} register="chrome" />
			) : (
				<IconButton icon="send" aria-label="Send" type="submit" disabled />
			)}
		</form>
	)
}
