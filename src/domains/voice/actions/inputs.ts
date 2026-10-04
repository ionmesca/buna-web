// Voice action inputs (Zod, strict). Apart from index.ts so a handler can import its input type
// without a cycle through the metadata that lazy-loads it.
import { z } from "zod"

export const talkToBunaInput = z.object({}).strict()

export const endVoiceInput = z.object({}).strict()

export const muteVoiceInput = z
	.object({
		muted: z
			.boolean()
			.optional()
			.describe("true closes the microphone, false opens it; leave out to switch it."),
	})
	.strict()

export const silenceVoiceInput = z.object({}).strict()
