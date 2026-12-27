// A reply that shows as it is written. The words come over the wire in uneven bursts and appear here
// one after another at an even pace, faster the more of them wait, so the reader sees writing rather
// than chunks. The checked reply that ends it usually carries on from the last word; where it reads
// differently it takes the draft's place at once. A reply from the past is simply there.
import { useContext, useEffect, useLayoutEffect, useRef, useState } from "react"
import { Motion } from "./motion"

/** The slowest pace, in characters a millisecond: a quick reader's. */
const LEAST = 0.04
/** While the reply is written, the words that wait appear over about this long. */
const BEHIND_MS = 400
/** Once it is whole, the rest follows sooner. */
const REST_MS = 150
/** The last word's fade (--dur-cross-off), before the words settle into plain text. */
const SETTLE_MS = 300

/** The whole words in the first `count` characters. */
function wordsOf(text: string, count: number): string {
	return count >= text.length ? text : text.slice(0, count).replace(/\S*$/, "").trimEnd()
}

export interface Writing {
	/** The words to show now. */
	shown: string
	/** Words are still on their way to the screen. */
	busy: boolean
	/** Words fade in as they appear; false once the reply stands. */
	live: boolean
}

export function useWriting(text: string, streaming: boolean): Writing {
	const motion = useContext(Motion)
	// A room opened again mid-reply picks up at the words that are already there.
	const [shown, setShown] = useState(() => (streaming && motion?.started.current ? "" : text))
	const [live, setLive] = useState(streaming)
	const last = useRef(shown)
	const now = text.startsWith(shown) ? shown : text
	useEffect(() => {
		if (!text.startsWith(last.current)) last.current = text
		if (streaming || last.current !== text) setLive(true)
		let at = last.current.length
		let then = performance.now()
		let settle: ReturnType<typeof setTimeout> | undefined
		const step = (time: number) => {
			const passed = Math.max(time - then, 0)
			then = time
			const waiting = text.length - at
			at += Math.max(passed * LEAST, (waiting * passed) / (streaming ? BEHIND_MS : REST_MS))
			last.current = wordsOf(text, at)
			setShown(last.current)
			if (at < text.length) frame = requestAnimationFrame(step)
			else if (!streaming) settle = setTimeout(() => setLive(false), SETTLE_MS)
		}
		let frame = requestAnimationFrame(step)
		return () => {
			cancelAnimationFrame(frame)
			clearTimeout(settle)
		}
	}, [text, streaming])
	const grew = motion?.grew
	// biome-ignore lint/correctness/useExhaustiveDependencies: the thread follows each new word
	useLayoutEffect(() => {
		if (live) grew?.()
	}, [now, live, grew])
	return { shown: now, busy: streaming || now !== text, live: live || now !== text }
}
