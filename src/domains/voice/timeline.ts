// The transcript buffer for one GPT-Live call, and the chat-to-voice relay. Pure: a port of the
// native LiveTimeline and LiveFeedRelay (contract §14.2 and §14.5). Request assembly is not here;
// the server builds the request from whatever `pending()` returns and hands back a cursor.

export interface TranscriptDelta {
	speaker: "user" | "assistant"
	text: string
	startMs: number
	endMs: number
}

/** The wire caps for one submission. Oldest deltas give way first. */
export const TIMELINE_CAPS = { items: 400, chars: 12_000 } as const
/** One thinking append carries at most this many characters. */
export const FEED_MAX_CHARS = 1600

const byTime = (a: TranscriptDelta, b: TranscriptDelta) =>
	a.startMs - b.startMs || a.endMs - b.endMs
const sorted = (items: readonly TranscriptDelta[]) => [...items].sort(byTime)

/**
 * Live deltas carry their own spacing, so text joins as delivered; a space is added only across a
 * real pause where neither side brought one (the server's rule in liveVoice.ts).
 */
export function joinTranscript(ordered: readonly TranscriptDelta[]): string {
	let text = ""
	let lastEnd: number | undefined
	for (const delta of ordered) {
		if (lastEnd !== undefined && text) {
			const clean = /\s$/.test(text) || /^[\s.,!?;:]/.test(delta.text)
			if (!clean && delta.startMs - lastEnd >= 300) text += " "
		}
		text += delta.text
		lastEnd = Math.max(lastEnd ?? delta.endMs, delta.endMs)
	}
	return text.split(/\s+/).filter(Boolean).join(" ")
}

export interface Timeline {
	readonly consumedThroughMs: number
	readonly replyIsOpen: boolean
	append(delta: TranscriptDelta): void
	/** The deltas to send, oldest first, within the wire caps. */
	pending(): TranscriptDelta[]
	/** The server moved the cursor: drop everything that ends at or before it. Never backwards. */
	consume(throughMs: number): void
	/** What the person said since the voice last spoke; with `afterMs`, only words ending past it. */
	userDraft(afterMs?: number): string
	hasPendingUserSpeech(): boolean
	lastUserEndMs(): number | undefined
	replyStartMs(): number | undefined
	/** The reply as far as the audio has played (segments starting at or before the time). */
	replyText(revealedThroughMs?: number): string
	endReply(): void
}

export function createTimeline(): Timeline {
	let deltas: TranscriptDelta[] = []
	let reply: TranscriptDelta[] = []
	let consumedThroughMs = 0
	let replyIsOpen = false
	return {
		get consumedThroughMs() {
			return consumedThroughMs
		},
		get replyIsOpen() {
			return replyIsOpen
		},
		append(delta) {
			if (!delta.text || delta.endMs <= consumedThroughMs) return
			deltas.push(delta)
			if (delta.speaker !== "assistant") return
			if (!replyIsOpen) {
				reply = []
				replyIsOpen = true
			}
			reply.push(delta)
		},
		pending() {
			const kept: TranscriptDelta[] = []
			let chars = 0
			for (const delta of sorted(deltas).reverse()) {
				if (kept.length >= TIMELINE_CAPS.items || chars + delta.text.length > TIMELINE_CAPS.chars)
					break
				kept.push(delta)
				chars += delta.text.length
			}
			return kept.reverse()
		},
		consume(throughMs) {
			if (throughMs <= consumedThroughMs) return
			consumedThroughMs = throughMs
			deltas = deltas.filter((delta) => delta.endMs > throughMs)
		},
		userDraft(afterMs = Number.NEGATIVE_INFINITY) {
			const ordered = sorted(deltas)
			const lastAssistant =
				ordered.findLast((d) => d.speaker === "assistant")?.startMs ?? Number.NEGATIVE_INFINITY
			return joinTranscript(
				ordered.filter(
					(d) => d.speaker === "user" && d.startMs > lastAssistant && d.endMs > afterMs,
				),
			)
		},
		hasPendingUserSpeech: () => deltas.some((d) => d.speaker === "user" && d.text.trim() !== ""),
		lastUserEndMs: () => deltas.findLast((d) => d.speaker === "user")?.endMs,
		replyStartMs: () => (reply.length ? Math.min(...reply.map((d) => d.startMs)) : undefined),
		replyText(revealedThroughMs = Number.POSITIVE_INFINITY) {
			return joinTranscript(sorted(reply).filter((d) => d.startMs <= revealedThroughMs))
		},
		endReply() {
			replyIsOpen = false
		},
	}
}

export interface FeedLine {
	key: string
	text: string
}

export interface FeedRelay {
	/** Takes the new lines; true when the window should open (nothing was pending). */
	accept(lines: readonly FeedLine[]): boolean
	/** The window closed: one message, newest lines kept when it would run long. */
	drain(): string | null
	hasPending(): boolean
}

export function createFeedRelay(): FeedRelay {
	const sent = new Set<string>()
	let pending: string[] = []
	return {
		accept(lines) {
			const wasEmpty = pending.length === 0
			for (const line of lines) {
				if (sent.has(line.key)) continue
				sent.add(line.key)
				const text = line.text.trim()
				if (text) pending.push(text)
			}
			return wasEmpty && pending.length > 0
		},
		drain() {
			if (pending.length === 0) return null
			const kept: string[] = []
			let length = 0
			for (const line of [...pending].reverse()) {
				const cost = line.length + (kept.length ? 1 : 0)
				if (length + cost > FEED_MAX_CHARS) break
				kept.unshift(line)
				length += cost
			}
			// A single line longer than the cap still goes, cut to it.
			const message = kept.length
				? kept.join("\n")
				: (pending.at(-1) ?? "").slice(0, FEED_MAX_CHARS)
			pending = []
			return message
		},
		hasPending: () => pending.length > 0,
	}
}
