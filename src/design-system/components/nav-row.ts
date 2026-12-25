// One row of a sidebar's navigation (the app's sidebar, its Collections, the Settings rail): the
// current page is a solid muted pill, a pointer's hover a lighter wash. Whole class names, for a
// link, a button or a routed anchor alike.
import { cn } from "../cn"

export const NAV_ROW = cn(
	"press-row group/nav flex h-(--nav-item-height) w-full min-w-0 items-center gap-sm rounded-chip px-sm",
	"text-left font-medium text-row-title text-label-primary outline-offset-[-2px] select-none",
	"aria-[current=page]:bg-muted",
	"[&>svg]:text-label-secondary aria-[current=page]:[&>svg]:text-label-primary",
)
