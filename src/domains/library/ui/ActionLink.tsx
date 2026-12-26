// A real link (open in a new tab, copy the address) whose plain click runs a navigation action, so
// a pointer, a key and the palette move through the same door (the shell's NavLink, which a domain
// may not import; lift both into one when the shell exports it).
import type { ComponentProps, MouseEvent } from "react"
import { useRunAction } from "@/actions"

export interface ActionLinkProps extends Omit<ComponentProps<"a">, "href" | "onClick"> {
	href: string
	/** The navigation action a plain click runs. */
	action: string
	input?: Record<string, unknown>
	/** What a plain click does instead, where the page can show it beside itself. */
	onOpen?(): void
}

export function ActionLink({ href, action, input, onOpen, ...rest }: ActionLinkProps) {
	const { run } = useRunAction(action)
	const onClick = (event: MouseEvent<HTMLAnchorElement>) => {
		if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
			return
		event.preventDefault()
		if (onOpen) onOpen()
		else void run(input ?? {})
	}
	return <a href={href} onClick={onClick} {...rest} />
}

/** The Read page's address (S6 owns the page and `open_recipe`). */
export const recipeHref = (recipeId: string) => `/recipes/${encodeURIComponent(recipeId)}`

/** A collection's page; Cooked and Archived use their shelf ids. */
export const collectionHref = (collectionId: string) =>
	`/library/collections/${encodeURIComponent(collectionId)}`
