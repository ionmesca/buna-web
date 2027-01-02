// "Connect an agent": the card beside Agents, or a sheet where there is no room for one. Its pages (the
// agents, one agent's steps, the moment it is in) are ConnectPages; the address says which is open.
import { type ComponentType, type ReactNode, useEffect, useRef } from "react"
import type { ConnectedToken } from "@/backend/schemas/settings"
import { cn } from "@/design-system/cn"
import { IconButton } from "@/design-system/components/IconButton"
import { HoldOpen } from "@/design-system/presence"
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/design-system/primitives/drawer"
import { backTo, useOpener } from "@/design-system/primitives/opener"
import type { AgentClient, KeySetup } from "../agent-setup"
import { Agents, agentOf, Connected, Steps } from "./ConnectPages"

export type SideCard = ComponentType<{
	title: string
	onBack?(): void
	onClose?(): void
	children: ReactNode
}>

const TITLE = "Connect an agent"

/** Focus goes in as the panel opens and on to each of its pages, and back to the button as it goes. */
function usePanelFocus(open: boolean, page: string) {
	const panel = useRef<HTMLFieldSetElement>(null)
	const opener = useOpener(open)
	// biome-ignore lint/correctness/useExhaustiveDependencies: every page of it takes the focus
	useEffect(() => {
		if (open) panel.current?.focus({ preventScroll: true })
	}, [open, page])
	useEffect(() => {
		if (!open) return
		return () => {
			if (document.activeElement === document.body) backTo(opener)()?.focus({ preventScroll: true })
		}
	}, [open, opener])
	return panel
}

export interface ConnectPanelProps {
	/** Asked for: a sheet rises, or the card takes focus. */
	open: boolean
	/** Nothing is connected yet: the card shows the agents by itself. */
	rests: boolean
	/** The agent whose steps are open; else the list. */
	client: string | undefined
	/** The agent that came in while it was open. */
	arrived: ConnectedToken | undefined
	keys: boolean
	url: string
	/** The shell's card beside the page, where there is room for one. */
	Card?: SideCard
	onPick(client: AgentClient): void
	/** From one agent's steps to the list. */
	onBack(): void
	onClose(): void
	onCreate?(setup?: KeySetup): void
}

export function ConnectPanel(props: ConnectPanelProps) {
	const { open, Card } = props
	if (Card) return open || props.rests ? <Panel {...props} Card={Card} /> : null
	return <HoldOpen value={open && props}>{(shown) => <Panel {...shown} open={open} />}</HoldOpen>
}

function Panel({
	open,
	client,
	arrived,
	keys,
	url,
	Card,
	onPick,
	onBack,
	onClose,
	onCreate,
}: ConnectPanelProps) {
	const picked = keys ? undefined : agentOf(client)
	const page = arrived ? "connected" : (picked?.id ?? "agents")
	const panel = usePanelFocus(open && Card !== undefined, page)
	const title = (!arrived && picked?.title) || TITLE
	const toList = picked && !arrived ? onBack : undefined
	const content = arrived ? (
		<Connected agent={arrived} onDone={onClose} />
	) : picked ? (
		<Steps client={picked.id} url={url} />
	) : (
		<Agents keys={keys} onPick={onPick} onCreate={onCreate} />
	)
	if (Card)
		return (
			<Card title={title} onBack={toList} onClose={open ? onClose : undefined}>
				<fieldset
					ref={panel}
					tabIndex={-1}
					data-next-step={open ? undefined : ""}
					aria-label={arrived ? `${arrived.label} is connected` : title}
					className="flex min-w-0 flex-col px-lg pt-xs pb-xxl outline-hidden"
				>
					{content}
				</fieldset>
			</Card>
		)
	return (
		<Drawer open={open} onOpenChange={(next) => !next && onClose()}>
			<DrawerContent>
				<DrawerHeader>
					<div className={cn("flex items-center gap-xs", toList && "-ml-sm")}>
						{toList ? (
							<IconButton
								icon="chevronLeft"
								aria-label="Back"
								className="-my-sm"
								onClick={toList}
							/>
						) : null}
						<DrawerTitle>{title}</DrawerTitle>
					</div>
				</DrawerHeader>
				<div className="flex flex-col pb-sm">{content}</div>
			</DrawerContent>
		</Drawer>
	)
}
