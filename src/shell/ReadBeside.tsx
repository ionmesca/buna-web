// A recipe read beside a page of recipes (the Library, a collection), as beside the Plan: on the
// desktop a plain click opens it at the right, and the page stays. Which one is in the address
// (`?read=`, and `servings` for its stepper), so a link opens it and Back closes it. A phone has the
// recipe's own page instead, also when it is turned upright with one open.
import { useRouter } from "@tanstack/react-router"
import { type ReactNode, useEffect, useMemo } from "react"
import { z } from "zod/mini"
import { useRecipeFiling, useRecipeSeed } from "@/domains/library"
import { ReadPage, recipePath } from "@/domains/recipe"
import { useFrame } from "./frame"
import { ListDetail } from "./ListDetail"
import { backBeside } from "./router-port"

export const readBesideSearch = {
	read: z.catch(z.optional(z.string().check(z.minLength(1), z.maxLength(120))), undefined),
	servings: z.catch(z.optional(z.coerce.number().check(z.int(), z.gte(1), z.lte(20))), undefined),
}

type Words = { read?: string; servings?: number; ask?: undefined; meal?: undefined }

/** The steps of a recipe beside its list. Opening it is one step Back can undo, however many are read
 *  after it; closing it is that step back. */
export function useBeside() {
	const router = useRouter()
	return useMemo(() => {
		const go = (words: Words, replace: boolean) =>
			void router.navigate({ to: ".", search: (now: Words) => ({ ...now, ...words }), replace })
		const reads = () => Boolean((router.latestLocation.search as Words).read)
		return {
			// The right side holds one card, the last one asked for: a recipe takes Ask's place, and a
			// meal's own sheet gives way to its recipe.
			open: (read: string) =>
				go({ read, servings: undefined, ask: undefined, meal: undefined }, reads()),
			close: () => void (backBeside() || go({ read: undefined, servings: undefined }, true)),
			serve: (servings: number) => go({ servings }, true),
		}
	}, [router])
}

/** On a phone the recipe the address names has a page, in place of this entry. */
function usePageOfItsOwn(read: string | undefined, servings: number | undefined) {
	const router = useRouter()
	useEffect(() => {
		if (read) void router.navigate({ href: recipePath(read, undefined, servings), replace: true })
	}, [read, servings, router])
}

export interface ReadBesideProps {
	read?: string
	servings?: number
	/** The page of recipes; `beside` is undefined where a recipe opens its own page. */
	children(beside?: { reading?: string; onRead(id: string): void }): ReactNode
}

export function ReadBeside({ read, servings, children }: ReadBesideProps) {
	const desktop = useFrame() === "desktop"
	const filing = useRecipeFiling()
	const seed = useRecipeSeed(read ?? "")
	const { open, close, serve } = useBeside()
	usePageOfItsOwn(desktop ? undefined : read, servings)
	const beside = useMemo(() => ({ reading: read, onRead: open }), [read, open])
	if (!desktop) return <ListDetail>{children()}</ListDetail>
	const detail = read ? (
		<ReadPage
			key={read}
			recipe={read}
			filing={filing}
			layout="pane"
			seed={seed}
			servings={servings}
			onServingsChange={serve}
			onClose={close}
		/>
	) : undefined
	return (
		<ListDetail detail={detail} at={read} onClose={close}>
			{children(beside)}
		</ListDetail>
	)
}
