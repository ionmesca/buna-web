// Ask where the person stands in Cook: about this step, or one of its ingredients. Before the first
// question, what Cook shows there and the questions people have at that point, each one tap away; then
// the question and its answer, and nothing of the household's other chat. It is the same chat all the same:
// the turn runs on in Chat, and is found there later. Cook draws the frame and its title.
import { type ReactNode, useEffect, useRef } from "react"
import { cn } from "@/design-system/cn"
import { Button } from "@/design-system/primitives/button"
import type { ChatAbout } from "../about"
import { gateOf, useChatStatus } from "../data"
import { cookDraft } from "../draft"
import { sharedPhotoTray } from "../photo-tray"
import { Composer } from "./Composer"
import { usePhotoPicker } from "./ComposerPhoto"
import { Gate, useGateOwner } from "./Empty"
import { type Suggestion, Suggestions } from "./Suggestions"
import { Thread } from "./Thread"
import { useChatActs, useChatThread } from "./use-chat"

export interface AskPlace {
	about: ChatAbout
	/** The field's own words: "Ask about this step". */
	ask: string
	/** `photo`: asked with a picture of it, so it opens the camera first. */
	asks: readonly (Suggestion & { photo?: boolean })[]
	/** What stands over the questions until one is asked. */
	intro?: ReactNode
	/** Opened to type, so the field takes the focus (never on a finger's screen): another number each time. */
	focus?: number
	/** Something has been asked here, so the intro made room for it. */
	onTalking?(talking: boolean): void
}

/** A question that goes out with a photo: the picker first, then both at once. None chosen, none asked. */
function useAskWithPhoto(send: (message: string, photoId?: string) => unknown) {
	const says = useRef("")
	const go = () => {
		const photo = sharedPhotoTray().read().photo
		if (photo) send(says.current, photo.id)
	}
	const picker = usePhotoPicker(go)
	const ask = (message: string) => {
		says.current = message
		if (sharedPhotoTray().read().photo) go()
		else picker.pick()
	}
	return [ask, picker.field] as const
}

/** Read standing, over a pan: the thread's own words, larger. */
const STOVE =
	"[--text-body:calc(var(--type-unit)*1.25)] [--text-body--line-height:calc(var(--type-unit)*1.6875)] desktop:[--text-body:calc(var(--type-unit)*1.125)] desktop:[--text-body--line-height:calc(var(--type-unit)*1.5)]"

export function AskHere({ place }: { place: AskPlace }) {
	const { about, asks, intro, onTalking } = place
	const status = useChatStatus()
	const thread = useChatThread(about)
	const draft = cookDraft(about)
	const acts = useChatActs(thread.store, { draft, about })
	const gate = status.status === "ready" ? gateOf(status.data) : "open"
	const owner = useGateOwner(gate)
	const [askWithPhoto, photoField] = useAskWithPhoto(acts.send)
	// The answer stays in sight also when it was the last one of the month.
	const talking = thread.rows.length > 0
	const wasQuiet = useRef(false)
	useEffect(() => {
		if (!talking && !thread.loading) wasQuiet.current = true
		onTalking?.(talking)
	}, [talking, thread.loading, onTalking])
	const pick = (id: string) => {
		const ask = asks.find((each) => each.id === id)
		if (!ask) return
		if (ask.photo) askWithPhoto(ask.says)
		else void acts.send(ask.says, sharedPhotoTray().read().photo?.id)
	}
	return (
		<div className="flex min-h-0 flex-1 flex-col">
			{talking ? (
				<div className={cn("flex min-h-0 flex-1 flex-col", STOVE)}>
					<Thread rows={thread.rows} acts={acts} scroll="self" arriving={wasQuiet.current} />
				</div>
			) : (
				<div className="no-scrollbar flex min-h-0 flex-1 flex-col gap-xl overflow-y-auto overscroll-contain px-xl pb-lg desktop:px-lg">
					{intro}
					{gate === "open" ? (
						thread.error ? (
							<p className="flex items-center justify-between gap-md text-subtitle text-label-secondary">
								Couldn't load the chat
								<Button size="sm" onClick={thread.error.retry}>
									Retry
								</Button>
							</p>
						) : (
							<Suggestions
								asks={asks}
								onPick={pick}
								className={cn(
									"[&_button]:min-h-13 [&_button]:gap-md [&_button]:text-body",
									thread.loading && "invisible",
								)}
							/>
						)
					) : (
						<Gate gate={gate} owner={owner} />
					)}
				</div>
			)}
			{photoField}
			{gate === "open" ? (
				<div className="shrink-0 px-lg pt-xs desktop:px-md">
					<Composer
						streaming={thread.streaming}
						onSend={acts.send}
						onStop={acts.stop}
						autoFocus={place.focus}
						here={{ ask: place.ask, draft }}
					/>
				</div>
			) : talking ? (
				<Gate gate={gate} owner={owner} brief />
			) : null}
		</div>
	)
}
