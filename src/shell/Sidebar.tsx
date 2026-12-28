// The desktop sidebar: the household's name with search and + (SidebarTop); the rooms (Plan P, Shopping
// S with its count, Library L, Activity); the Collections rows (S5's slot); and at the foot the setup
// pill, who lives here, and the button that folds it all to icons ([), kept on this device. While cooking
// it is folded, whatever was chosen, so the steps have the room. While Settings is open its menu has the
// rooms' place, under the way back.
import { useLocation } from "@tanstack/react-router"
import type { ReactNode } from "react"
import { useRunAction } from "@/actions"
import { cn } from "@/design-system/cn"
import { IconButton } from "@/design-system/components/IconButton"
import { NAV_ROW } from "@/design-system/components/nav-row"
import { ScrollBar } from "@/design-system/components/ScrollBar"
import { Icon, type IconName } from "@/design-system/icons/Icon"
import { HouseholdFaces } from "./after-paint"
import { MenuPlace } from "./cards"
import { NavLink } from "./NavLink"
import { useShellPreferences } from "./preferences"
import { ROOM_TITLE, type Room, roomAt } from "./rooms"
import { SidebarTop } from "./SidebarTop"
import { useShellSlots } from "./slots-context"

interface RoomLinkProps {
	room: Room
	icon: IconName
	path: string
	action: string
	current: Room | null
	folded: boolean
	trailing?: ReactNode
}

function RoomLink({ room, icon, path, action, current, folded, trailing }: RoomLinkProps) {
	const here = current === room
	return (
		<NavLink
			href={path}
			action={action}
			className={cn(NAV_ROW, folded && "justify-center")}
			aria-current={here ? "page" : undefined}
			{...(folded && { "aria-label": ROOM_TITLE[room], "data-tip": "right" })}
		>
			<Icon name={icon} active={here} size="sm" />
			{folded ? null : (
				<>
					<span className="min-w-0 flex-1 truncate">{ROOM_TITLE[room]}</span>
					{trailing}
				</>
			)}
		</NavLink>
	)
}

function Rooms(at: { current: Room | null; folded: boolean }) {
	const { ShoppingCount } = useShellSlots()
	return (
		<nav aria-label="Rooms" className="flex flex-col gap-px">
			<RoomLink room="plan" icon="plan" path="/plan" action="go_plan" {...at} />
			<RoomLink
				room="shopping"
				icon="shopping"
				path="/shopping"
				action="go_shopping"
				{...at}
				trailing={
					ShoppingCount ? (
						<span className="tabular text-footnote text-label-secondary">
							<ShoppingCount />
						</span>
					) : null
				}
			/>
			<RoomLink room="library" icon="library" path="/library" action="go_library" {...at} />
			<RoomLink
				room="activity"
				icon="clock"
				path="/library/activity"
				action="open_activity"
				{...at}
			/>
		</nav>
	)
}

interface SidebarProps {
	cooking?: boolean
	/** Settings is on screen: its menu takes the rooms' place. */
	settings?: boolean
}

function Foot({ folded, cooking, settings }: Required<SidebarProps> & { folded: boolean }) {
	const { SetupPill } = useShellSlots()
	const fold = useRunAction("fold_sidebar")
	return (
		<div className="mt-auto flex flex-col gap-sm">
			{/* Settings' menu says how far setup has got. */}
			{SetupPill && !folded && !settings ? <SetupPill /> : null}
			<div
				className={cn("flex items-center", folded ? "flex-col gap-sm" : "min-h-(--icon-button)")}
			>
				<HouseholdFaces folded={folded} />
				{cooking ? null : (
					<IconButton
						icon="sidebar"
						aria-label={folded ? "Open the sidebar" : "Fold the sidebar"}
						shortcut="["
						register="chrome"
						size="desktop"
						shape="chip"
						className={folded ? undefined : "ml-auto"}
						onClick={() => void fold.run({})}
					/>
				)}
			</div>
		</div>
	)
}

/** Back to the page Settings was opened from. */
function LeaveSettings({ folded }: { folded: boolean }) {
	const { run } = useRunAction("close_settings")
	return (
		<button
			type="button"
			aria-label="Leave Settings"
			data-tip={folded ? "right" : undefined}
			className={cn(NAV_ROW, "shrink-0", folded && "justify-center")}
			onClick={() => void run({})}
		>
			<Icon name="chevronLeft" size="sm" />
			{folded ? null : <span className="font-semibold">Settings</span>}
		</button>
	)
}

export function Sidebar({ cooking = false, settings = false }: SidebarProps) {
	const current = useLocation({ select: (at) => roomAt(at.pathname, at.state.trail) })
	const { SidebarCollections } = useShellSlots()
	const folded = useShellPreferences().folded || cooking
	return (
		<>
			<aside
				aria-label="Navigation"
				data-shell="sidebar"
				data-folded={folded ? "" : undefined}
				// Its ground runs on under a phone's camera, held sideways; its rows start beside it.
				className="flex h-dvh w-(--content-left) shrink-0 flex-col gap-lg overflow-y-auto overflow-x-clip py-sm pr-sm pl-[calc(var(--spacing-sm)+env(safe-area-inset-left))]"
			>
				{settings ? (
					<>
						<LeaveSettings folded={folded} />
						<MenuPlace />
					</>
				) : (
					<>
						<SidebarTop folded={folded} />
						<Rooms current={current} folded={folded} />
						{SidebarCollections ? <SidebarCollections folded={folded} /> : null}
					</>
				)}
				<Foot folded={folded} cooking={cooking} settings={settings} />
			</aside>
			<ScrollBar />
		</>
	)
}
