// The desktop sidebar (web prototype `sidebar()`): the product row (logo square + "Buna"), search
// (⌘K) and + (C); the rooms (Plan P, Shopping S with its count, Library L, Ask Buna A); the
// Collections rows (S5's slot); and the footer (setup pill, Shortcuts, Settings, the person).
import { useLocation } from "@tanstack/react-router"
import type { ReactNode } from "react"
import { useRunAction } from "@/actions"
import { useSession } from "@/backend"
import { cn } from "@/design-system/cn"
import { BeetMarkTile } from "@/design-system/components/BeetMark"
import { IconButton } from "@/design-system/components/IconButton"
import { Icon, type IconName } from "@/design-system/icons/Icon"
import { useAskOpen } from "./ask-state"
import { NavLink } from "./NavLink"
import { PlusDesktop } from "./PlusSheet"
import { placeOf, type Room } from "./rooms"
import { useShellSlots } from "./slots-context"

const ITEM = cn(
	"group/nav flex h-(--nav-item-height) w-full min-w-0 cursor-pointer items-center gap-sm rounded-chip px-sm",
	"text-left text-row-title text-label-primary outline-offset-[-2px] select-none",
	// Only the pointer's hover fades; a room switch (often a key) changes the highlight at once.
	"hover:bg-fill-hover hover:transition-[background-color] hover:duration-(--dur-hover) hover:ease-out",
	"active:bg-muted active:duration-0 aria-[current=page]:bg-muted aria-pressed:bg-muted",
)

function Item({
	icon,
	label,
	active,
	trailing,
}: {
	icon: IconName
	label: string
	active?: boolean
	trailing?: ReactNode
}) {
	return (
		<>
			<Icon
				name={icon}
				active={active}
				size="sm"
				className={active ? "" : "text-label-secondary"}
			/>
			<span className="min-w-0 flex-1 truncate">{label}</span>
			{trailing}
		</>
	)
}

function RoomLink({
	room,
	icon,
	label,
	path,
	action,
	current,
	trailing,
}: {
	room: Room
	icon: IconName
	label: string
	path: string
	action: string
	current: Room | null
	trailing?: ReactNode
}) {
	const here = current === room
	return (
		<NavLink href={path} action={action} className={ITEM} aria-current={here ? "page" : undefined}>
			<Item icon={icon} label={label} active={here} trailing={trailing} />
		</NavLink>
	)
}

function Me() {
	const session = useSession()
	const name = session.status === "signedIn" ? session.user.name : ""
	if (!name) return null
	return (
		<div className="flex h-(--list-row-height) items-center gap-sm px-sm text-row-title text-label-primary">
			<span
				aria-hidden="true"
				className="grid size-6 shrink-0 place-items-center rounded-full bg-muted text-micro text-label-secondary"
			>
				{name.slice(0, 1).toUpperCase()}
			</span>
			<span className="min-w-0 flex-1 truncate">{name}</span>
		</div>
	)
}

function ProductRow() {
	const palette = useRunAction("open_palette")
	return (
		<div className="flex items-center gap-xs">
			<NavLink
				href="/plan"
				action="go_plan"
				aria-label="Buna, go to Plan"
				className={cn(ITEM, "flex-1 gap-sm font-semibold")}
			>
				<BeetMarkTile side={22} tone="logo" />
				<span>Buna</span>
			</NavLink>
			<IconButton
				icon="search"
				aria-label="Search and commands"
				register="chrome"
				size="desktop"
				onClick={() => void palette.run({})}
			/>
			<PlusDesktop
				trigger={
					// Open shows as the chrome's selected wash; the + glyph stays (its Fill art is a square).
					<IconButton
						icon="add"
						aria-label="Add or ask"
						register="chrome"
						size="desktop"
						className="data-popup-open:text-label-primary data-popup-open:before:bg-chrome-selected-wash"
					/>
				}
			/>
		</div>
	)
}

function Rooms({ current }: { current: Room | null }) {
	const { ShoppingCount } = useShellSlots()
	const askOpen = useAskOpen()
	const ask = useRunAction("open_ask")
	return (
		<nav aria-label="Rooms" className="flex flex-col gap-px">
			<RoomLink
				room="plan"
				icon="plan"
				label="Plan"
				path="/plan"
				action="go_plan"
				current={current}
			/>
			<RoomLink
				room="shopping"
				icon="shopping"
				label="Shopping"
				path="/shopping"
				action="go_shopping"
				current={current}
				trailing={
					ShoppingCount ? (
						<span className="tabular text-footnote text-label-secondary">
							<ShoppingCount />
						</span>
					) : null
				}
			/>
			<RoomLink
				room="library"
				icon="library"
				label="Library"
				path="/library"
				action="go_library"
				current={current}
			/>
			<button
				type="button"
				className={ITEM}
				aria-pressed={askOpen}
				onClick={() => void ask.run({})}
			>
				<Item icon="chat" label="Ask Buna" active={askOpen} />
			</button>
		</nav>
	)
}

function Footer({ current }: { current: Room | null }) {
	const { SetupPill } = useShellSlots()
	const shortcuts = useRunAction("show_shortcuts")
	return (
		<div className="mt-auto flex flex-col gap-px">
			{SetupPill ? <SetupPill /> : null}
			<button type="button" className={ITEM} onClick={() => void shortcuts.run({})}>
				<Item icon="keyboard" label="Shortcuts" />
			</button>
			<RoomLink
				room="settings"
				icon="settings"
				label="Settings"
				path="/settings"
				action="go_settings"
				current={current}
			/>
			<Me />
		</div>
	)
}

export function Sidebar() {
	const current = placeOf(useLocation({ select: (l) => l.pathname })).room
	const { SidebarCollections } = useShellSlots()
	return (
		<aside
			aria-label="Navigation"
			className="flex h-dvh w-(--sidebar-width-narrow) shrink-0 flex-col gap-md overflow-y-auto border-r-(length:--hairline) border-divider bg-surface px-sm py-sm desktop-wide:w-(--sidebar-width)"
		>
			<ProductRow />
			<Rooms current={current} />
			{SidebarCollections ? <SidebarCollections /> : null}
			<Footer current={current} />
		</aside>
	)
}
