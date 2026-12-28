// What stands in Add a recipe, which outlives the sheet it is in. The page can be left with it open (on a
// phone Ask is a page of its own), and photos of a cookbook's page are not as quick to bring again as a link:
// closed with some staged, they are there when it opens again for the same household. What was on its way
// when it went is answered here too, so it is never offered again as if it had not been sent. In memory only.
import { useEffect, useLayoutEffect, useRef, useState } from "react"
import type { StagedFile } from "../attachments"
import type { ImportNotice } from "./ImportNotice"

export interface FormState {
	/** The field's text: a link or many. */
	link: string
	files: StagedFile[]
	/** What is on its way: the links, or the photos or PDF, which nothing can join or leave meanwhile. */
	sending?: "links" | "files"
	notice?: ImportNotice
}

export interface HeldForm {
	now(): FormState
	set(change: Partial<FormState>): void
	subscribe(tell: () => void): () => void
}

export function holdForm(): HeldForm {
	let form: FormState = { link: "", files: [] }
	let told = () => {}
	return {
		now: () => form,
		set: (change) => {
			form = { ...form, ...change }
			told()
		},
		subscribe: (tell) => {
			told = tell
			return () => {
				if (told === tell) told = () => {}
			}
		},
	}
}

interface Left {
	household: string | undefined
	form: HeldForm
	/** It went with something on its way, or with its page: more than photos bring it back. */
	whole: boolean
}
let left: Left | null = null

/** What was left for this household. Looked at as the next one opens, for a photo picked just before it was
 *  closed lands while it is closing. */
function leftFor(household: string | undefined) {
	if (left?.household !== household) return
	return left?.whole || left?.form.now().files.length ? left.form : undefined
}

/** The form that opens owns what was left; what was another household's is let go. */
function claim(household: string | undefined) {
	if (left && left.household !== household)
		for (const { preview } of left.form.now().files) if (preview) URL.revokeObjectURL(preview)
	left = null
}

/** The form left for this household, or an empty one; kept again as it closes or goes, unless it is closed
 *  with nothing but a link in it. */
export function useKeptForm(household: string | undefined, open: boolean): HeldForm {
	const [form] = useState(() => leftFor(household) ?? holdForm())
	const last = useRef({ household, open })
	useLayoutEffect(() => {
		last.current = { household, open }
	})
	// Left as it starts to close, not once it has gone: opened again meanwhile, the next one looks for it
	// before this one is taken away.
	// biome-ignore lint/correctness/useExhaustiveDependencies: a household known later keeps its form
	useEffect(() => {
		if (!open) return
		claim(household)
		return () => {
			const { household, open } = last.current
			const { link, sending } = form.now()
			left = { household, form, whole: Boolean(sending || (open && link)) }
		}
	}, [open])
	// What was said is over once it has gone; what the answer says is there when it opens again.
	useEffect(
		() => () => {
			if (!form.now().sending) form.set({ notice: undefined })
		},
		[form],
	)
	return form
}
