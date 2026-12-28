// A page's own menu in the sidebar, in the rooms' place while the page is open: Settings. The sidebar folds it
// to icons as it does the rooms, so the menu is told which it is.
import type { ReactNode } from "react"
import { createPortal } from "react-dom"
import { useTable } from "./cards"
import { useShellPreferences } from "./preferences"

export function InSidebar({ children }: { children(folded: boolean): ReactNode }) {
	const { menu } = useTable()
	const { folded } = useShellPreferences()
	return menu ? createPortal(children(folded), menu) : null
}
