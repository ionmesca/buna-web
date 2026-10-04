// A real link into Settings whose plain click runs `open_settings_section` (the action Settings
// owns, by name), so a pointer and an agent move through one door.
import type { ComponentProps, MouseEvent } from "react"
import { useRunAction } from "@/actions"

export function SectionLink({
	section,
	...rest
}: Omit<ComponentProps<"a">, "href" | "onClick"> & { section: string }) {
	const { run } = useRunAction("open_settings_section")
	const onClick = (event: MouseEvent<HTMLAnchorElement>) => {
		if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
			return
		event.preventDefault()
		void run({ section })
	}
	return <a href={`/settings/${section}`} onClick={onClick} {...rest} />
}
