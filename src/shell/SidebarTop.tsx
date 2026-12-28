// The top of the sidebar: the household's name, which opens its menu (HouseholdMenu), then search (⌘K)
// and + (C). Folded, the same three stand under each other.
import { useState } from "react"
import { useRunAction } from "@/actions"
import { cn } from "@/design-system/cn"
import { BunaTile } from "@/design-system/components/BunaMark"
import { IconButton } from "@/design-system/components/IconButton"
import { opensMenu } from "@/design-system/components/menu-rows"
import { NAV_ROW } from "@/design-system/components/nav-row"
import { Icon } from "@/design-system/icons/Icon"
import { HouseholdMenu, PlusDesktop } from "./after-paint"
import { useHouseholdName } from "./household-name"
import { couldNotOpen } from "./LoadTrouble"
import { shellUi, useShellUi } from "./ui-store"
import { usePlusPress } from "./usePlusPress"

const closePlus = couldNotOpen(() => shellUi.close("plus"))

function HouseholdName({ folded }: { folded: boolean }) {
	const name = useHouseholdName()
	const [open, setOpen] = useState(false)
	const close = () => setOpen(false)
	return (
		<>
			<button
				type="button"
				aria-label={`${name}, household menu`}
				aria-haspopup="menu"
				aria-expanded={open}
				data-tip={folded ? "right" : "cut"}
				className={cn(
					NAV_ROW,
					"gap-sm",
					folded ? "justify-center px-0" : "w-auto flex-initial px-1.5",
				)}
				{...opensMenu(true, () => setOpen(true))}
			>
				{/* A narrow window's sidebar has room for the name or the tile. */}
				<BunaTile side={24} className={folded ? undefined : "max-[56.25rem]:hidden"} />
				<span className={cn("min-w-0 truncate font-semibold", folded && "hidden")}>{name}</span>
				{folded ? null : <Icon name="chevronDown" className="size-3! shrink-0" />}
			</button>
			<HouseholdMenu when={open} open={open} onClose={close} onLoadError={couldNotOpen(close)} />
		</>
	)
}

export function SidebarTop({ folded }: { folded: boolean }) {
	const palette = useRunAction("open_palette")
	const ui = useShellUi()
	const press = usePlusPress()
	return (
		<div className={cn("flex items-center gap-xs", folded && "flex-col")}>
			<HouseholdName folded={folded} />
			<div className={cn("flex items-center gap-xs", folded ? "flex-col" : "ml-auto")}>
				<IconButton
					icon="search"
					aria-label="Search and commands"
					shortcut="mod+k"
					register="chrome"
					size="desktop"
					onClick={() => void palette.run({})}
				/>
				<PlusDesktop when={ui.plus} onLoadError={closePlus} press={press} />
			</div>
		</div>
	)
}
