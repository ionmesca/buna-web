// A real link (open in a new tab, copy the address) whose plain click runs the navigation action, so
// a pointer, a key and an agent move through the same door (ADR 0005).
import type { ComponentProps, MouseEvent } from "react"
import { useRunAction } from "@/actions"
import { backTo } from "./router-port"

export interface NavLinkProps extends Omit<ComponentProps<"a">, "href" | "onClick"> {
	href: string
	/** The navigation action a plain click runs. */
	action: string
	input?: Record<string, unknown>
	/** A page's own ‹: back to the page as it was left, if it is behind this one. */
	back?: boolean
}

export function NavLink({ href, action, input, back, ...rest }: NavLinkProps) {
	const { run } = useRunAction(action)
	const onClick = (event: MouseEvent<HTMLAnchorElement>) => {
		if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
			return
		event.preventDefault()
		if (!back || !backTo(href)) void run(input ?? {})
	}
	return <a href={href} onClick={onClick} {...rest} />
}
