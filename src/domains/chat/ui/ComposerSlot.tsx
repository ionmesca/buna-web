// The composer's trailing slot (native AgentComposer): one control by precedence, Stop while a
// reply streams, Send when there is text, else Talk to Buna when voice is available here.
import { type ReactNode, useEffect, useRef } from "react"
import { cn } from "@/design-system/cn"
import { IconButton } from "@/design-system/components/IconButton"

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

export type SlotKind = "stop" | "send" | "voice" | "idle"

/** The one trailing control, by precedence: Stop, Send, Talk to Buna, then Send at rest. */
export function slotKind(streaming: boolean, canSend: boolean, voice: boolean): SlotKind {
	if (streaming) return "stop"
	if (canSend) return "send"
	return voice ? "voice" : "idle"
}

export function Trailing({
	kind,
	voice,
	onStop,
}: {
	kind: SlotKind
	voice?: () => void
	onStop(): void
}) {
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
