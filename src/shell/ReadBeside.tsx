// A recipe read beside a page of recipes (the Library, a collection), as beside the Plan: on the
// desktop a plain click opens it at the right, and the page stays. Which one is in the address
// (`?read=`, and `servings` for its stepper), so a link opens it and Back closes it. A phone opens the
// recipe's own page, and leaves `read` unread.
import { useNavigate } from "@tanstack/react-router"
import { type ReactNode, useCallback, useMemo } from "react"
import { z } from "zod/mini"
import { useRecipeFiling, useRecipeSeed } from "@/domains/library"
import { ReadPage } from "@/domains/recipe"
import { useFrame } from "./frame"
import { ListDetail } from "./ListDetail"

export const readBesideSearch = {
	read: z.catch(z.optional(z.string().check(z.minLength(1), z.maxLength(120))), undefined),
	servings: z.catch(z.optional(z.coerce.number().check(z.int(), z.gte(1), z.lte(20))), undefined),
}

/** The address with `patch` over it, without the words that say nothing. The right side holds one card,
 *  the last one asked for, so a recipe takes Ask's place. */
export function patched(now: object, patch: { read?: string }): Record<string, unknown> {
	const next = { ...now, ...patch, ...(patch.read && { ask: undefined }) }
	return Object.fromEntries(Object.entries(next).filter(([, value]) => value !== undefined))
}

export interface ReadBesideProps {
	read?: string
	servings?: number
	/** The page of recipes; `beside` is undefined where a recipe opens its own page. */
	children(beside?: { reading?: string; onRead(id: string): void }): ReactNode
}

type Words = { read?: string; servings?: number }

export function ReadBeside({ read, servings, children }: ReadBesideProps) {
	const navigate = useNavigate()
	const desktop = useFrame() === "desktop"
	const filing = useRecipeFiling()
	const seed = useRecipeSeed(read ?? "")
	const go = useCallback(
		(words: Words, replace = false) =>
			void navigate({
				to: ".",
				search: (now: Words) => patched(now, words),
				replace,
			}),
		[navigate],
	)
	const onRead = useCallback((id: string) => go({ read: id, servings: undefined }), [go])
	const close = useCallback(() => go({ read: undefined, servings: undefined }), [go])
	const beside = useMemo(() => ({ reading: read, onRead }), [read, onRead])
	if (!desktop) return <ListDetail>{children()}</ListDetail>
	const detail = read ? (
		<ReadPage
			key={read}
			recipe={read}
			filing={filing}
			layout="pane"
			seed={seed}
			servings={servings}
			onServingsChange={(next) => go({ servings: next }, true)}
			onClose={close}
		/>
	) : undefined
	return (
		<ListDetail detail={detail} at={read} onClose={close}>
			{children(beside)}
		</ListDetail>
	)
}
