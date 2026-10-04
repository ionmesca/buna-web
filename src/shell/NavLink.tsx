// A real link (open in a new tab, copy the address) whose plain click runs the navigation action, so
// a pointer, a key and an agent move through the same door (ADR 0005).
import type { ComponentProps, MouseEvent } from "react"
import { useRunAction } from "@/actions"

export interface NavLinkProps extends Omit<ComponentProps<"a">, "href" | "onClick"> {
	href: string
	/** The navigation action a plain click runs. */
	action: string
	input?: Record<string, unknown>
}

export function NavLink({ href, action, input, ...rest }: NavLinkProps) {
	const { run } = useRunAction(action)
	const onClick = (event: MouseEvent<HTMLAnchorElement>) => {
		if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
			return
		event.preventDefault()
		void run(input ?? {})
	}
	return <a href={href} onClick={onClick} {...rest} />
}
