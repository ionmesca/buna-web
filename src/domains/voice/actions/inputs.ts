// Voice action inputs (Zod, strict). Apart from index.ts so a handler can import its input type
// without a cycle through the metadata that lazy-loads it.
import { z } from "zod/mini"

export const talkToBunaInput = z.strictObject({})

export const endVoiceInput = z.strictObject({})

export const muteVoiceInput = z.strictObject({
	muted: z
		.optional(z.boolean())
		.check(z.describe("true closes the microphone, false opens it; leave out to switch it.")),
})

export const silenceVoiceInput = z.strictObject({})
