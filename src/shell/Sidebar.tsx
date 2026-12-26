// The desktop sidebar (web prototype `sidebar()`): the product row (logo square + "Buna"), search
// (⌘K) and + (C); the rooms (Plan P, Shopping S with its count, Library L, Ask Buna A); the
// Collections rows (S5's slot); and the footer (setup pill, Shortcuts, Settings, the person).
import { useLocation } from "@tanstack/react-router"
import type { ReactNode } from "react"
import { useRunAction } from "@/actions"
import { useAssistant, useSession } from "@/backend"
import { cn } from "@/design-system/cn"
import { BeetMarkTile } from "@/design-system/components/BeetMark"
import { IconButton } from "@/design-system/components/IconButton"
import { NAV_ROW } from "@/design-system/components/nav-row"
import { ScrollBar } from "@/design-system/components/ScrollBar"
import { Icon, type IconName } from "@/design-system/icons/Icon"
import { useSignedInPerson } from "@/domains/settings"
import { AccountAvatar } from "./AccountAvatar"
import { PlusDesktop } from "./after-paint"
import { useAskOpen } from "./ask-state"
import { couldNotOpen } from "./LoadTrouble"
import { NavLink } from "./NavLink"
import { placeOf, type Room } from "./rooms"
import { useShellSlots } from "./slots-context"
import { shellUi, useShellUi } from "./ui-store"
import { usePlusPress } from "./usePlusPress"

const closePlus = couldNotOpen(() => shellUi.close("plus"))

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
			{/* A pressed toggle (Ask open over a page) shows its filled icon alone: the row fill marks the
			    current page, so the sidebar never shows two (F87). */}
			<Icon name={icon} active={active} size="sm" />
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
		<NavLink
			href={path}
			action={action}
			className={NAV_ROW}
			aria-current={here ? "page" : undefined}
		>
			<Item icon={icon} label={label} active={here} trailing={trailing} />
		</NavLink>
	)
}

function Me() {
	const session = useSession()
	const { name } = useSignedInPerson()
	// Nobody named yet, on an open that draws the rooms before the session answers: keep the row's place.
	if (!name)
		return session.status === "loading" ? (
			<div aria-hidden="true" className="h-(--list-row-height)" />
		) : null
	return (
		<div className="flex h-(--list-row-height) items-center gap-sm px-sm text-row-title text-label-primary">
			<AccountAvatar size={24} />
			<span className="min-w-0 flex-1 truncate">{name}</span>
		</div>
	)
}

function ProductRow() {
	const palette = useRunAction("open_palette")
	const ui = useShellUi()
	const press = usePlusPress()
	return (
		<div className="flex items-center gap-xs">
			<NavLink
				href="/plan"
				action="go_plan"
				aria-label="Buna, go to Plan"
				className={cn(NAV_ROW, "flex-1 gap-sm font-semibold")}
			>
				{/* In a span, out of reach of the row's ink for its own icon: the mark is white on green. */}
				<span className="flex">
					<BeetMarkTile side={22} tone="logo" />
				</span>
				<span>Buna</span>
			</NavLink>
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
	)
}

function Rooms({ current }: { current: Room | null }) {
	const { ShoppingCount } = useShellSlots()
	const askOpen = useAskOpen()
	const ask = useRunAction("open_ask")
	const assistant = useAssistant()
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
			{/* Current on the Chat page; pressed while Ask is open over another page (F36). An install
			    without the assistant has no Ask. */}
			{assistant ? (
				<button
					type="button"
					className={NAV_ROW}
					aria-current={current === "chat" ? "page" : undefined}
					aria-pressed={current === "chat" ? undefined : askOpen}
					onClick={() => void ask.run({})}
				>
					<Item icon="chat" label="Ask Buna" active={current === "chat" || askOpen} />
				</button>
			) : null}
		</nav>
	)
}

function Footer({ current }: { current: Room | null }) {
	const { SetupPill } = useShellSlots()
	const shortcuts = useRunAction("show_shortcuts")
	return (
		<div className="mt-auto flex flex-col gap-px">
			{SetupPill ? <SetupPill /> : null}
			<button type="button" className={NAV_ROW} onClick={() => void shortcuts.run({})}>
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
		<>
			<aside
				aria-label="Navigation"
				// Its ground runs on under a phone's camera, held sideways; its rows start beside it.
				className="flex h-dvh w-[calc(var(--sidebar-width-narrow)+env(safe-area-inset-left))] shrink-0 flex-col gap-md overflow-y-auto border-r-(length:--hairline) border-divider bg-surface py-sm pr-sm pl-[calc(var(--spacing-sm)+env(safe-area-inset-left))] desktop-wide:w-[calc(var(--sidebar-width)+env(safe-area-inset-left))]"
			>
				<ProductRow />
				<Rooms current={current} />
				{SidebarCollections ? <SidebarCollections /> : null}
				<Footer current={current} />
			</aside>
			<ScrollBar />
		</>
	)
}
