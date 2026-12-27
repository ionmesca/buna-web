// The five rows of "Set up this Buna" (web prototype selfhost.js): done rows tick and recede, open
// rows say what to add and link to where it is done. Email can be skipped on this device, with Undo.
// Folded (Plan, on a phone), only the next open row shows; a wide window always shows them all.
import { useRunAction } from "@/actions"
import { cn } from "@/design-system/cn"
import { showToast } from "@/design-system/components/Toast"
import { Icon } from "@/design-system/icons/Icon"
import { Button, buttonVariants } from "@/design-system/primitives/button"
import type { SetupItem, SetupItemId } from "../rules"
import { SectionLink } from "./SectionLink"

interface ItemCopy {
	title: string
	detail?: string
	doneDetail?: string
	section?: string
	verb?: string
}

const COPY: Record<SetupItemId, ItemCopy> = {
	own: { title: "You own this Buna", doneDetail: "Keys, email and setup are yours to manage." },
	agent: {
		title: "Turn on Ask Buna",
		detail: "Add an OpenRouter key. It runs Ask Buna, planning and recipe import.",
		doneDetail: "Key set on the server.",
		section: "keys",
		verb: "Add key",
	},
	voice: {
		title: "Turn on voice",
		detail: "Add an OpenAI key. It also lets Ask Buna read photos.",
		doneDetail: "Key set on the server.",
		section: "keys",
		verb: "Add key",
	},
	email: {
		title: "Send emails",
		detail:
			"Add a Resend key and a sender address. Without it, invites are links you share yourself.",
		doneDetail: "Key set on the server. Invites go out by email.",
		section: "email",
		verb: "Set up",
	},
	connect: {
		title: "Connect your own agent",
		detail: "It can plan meals and add recipes.",
		doneDetail: "Connected.",
		section: "connected-apps",
		verb: "Connect",
	},
	invite: {
		title: "Invite your household",
		detail: "Members share the plan and the list.",
		doneDetail: "Invites sent.",
		section: "household",
		verb: "Invite",
	},
}

const SKIPPED = "Skipped. Invites are links you share yourself."

function Mark({ done }: { done: boolean }) {
	return done ? (
		<Icon name="done" active size="md" label="Done" className="text-status-success" />
	) : (
		<Icon name="circle" size="md" label="Not done" className="text-placeholder" />
	)
}

function SkipEmail() {
	const { run } = useRunAction("skip_email_setup")
	const skip = async () => {
		const result = await run({ skipped: true })
		if (result.ok)
			showToast({
				message: "Skipped email",
				actionLabel: "Undo",
				onAction: () => void run({ skipped: false }),
			})
	}
	return (
		<Button
			variant="quiet"
			size="sm"
			className={cn(PHONE_TARGET, "max-desktop:-ml-md")}
			onClick={skip}
		>
			Skip
		</Button>
	)
}

/** 44 px on a phone, the compact 32 px on desktop. */
const PHONE_TARGET = "min-h-(--touch-target) desktop:min-h-8"

function ItemRow({
	item,
	emailSkipped,
	folded,
}: {
	item: SetupItem
	emailSkipped: boolean
	/** Hidden below the desktop width: the card is folded and this is not the next step. */
	folded: boolean
}) {
	const copy = COPY[item.id]
	const skipped = item.id === "email" && emailSkipped && item.done
	return (
		<li
			className={cn(
				"grid grid-cols-[auto_1fr] items-start gap-x-md gap-y-sm px-lg py-md desktop:grid-cols-[auto_1fr_auto] desktop:items-center",
				"border-divider border-t-(length:--hairline)",
				folded && "max-desktop:hidden",
			)}
		>
			<span className="pt-0.5 desktop:self-start">
				<Mark done={item.done} />
			</span>
			<div className="flex min-w-0 flex-col gap-0.5">
				<span
					className={cn(
						"flex flex-wrap items-center gap-sm",
						item.done ? "text-body text-label-secondary" : "text-row-title text-label-primary",
					)}
				>
					{copy.title}
					{item.tag && !item.done ? (
						<span className="rounded-capsule bg-muted px-sm text-caption text-label-secondary">
							{item.tag}
						</span>
					) : null}
				</span>
				{item.noDetail ? null : (
					<span className="text-subtitle text-label-secondary text-pretty">
						{skipped ? SKIPPED : item.done ? copy.doneDetail : copy.detail}
					</span>
				)}
			</div>
			{!item.done && copy.section ? (
				<div className="col-start-2 flex items-center gap-xs desktop:col-start-3">
					{item.id === "email" ? <SkipEmail /> : null}
					<SectionLink
						section={copy.section}
						className={cn(buttonVariants({ variant: "ordinary", size: "sm" }), PHONE_TARGET)}
					>
						{copy.verb}
					</SectionLink>
				</div>
			) : null}
		</li>
	)
}

export function SetupChecklist({
	id,
	items,
	emailSkipped,
	folded = false,
}: {
	id?: string
	items: SetupItem[]
	emailSkipped: boolean
	/** Show only the next open row below the desktop width. */
	folded?: boolean
}) {
	const next = items.find((item) => !item.done)?.id
	return (
		<ul id={id}>
			{items.map((item) => (
				<ItemRow
					key={item.id}
					item={item}
					emailSkipped={emailSkipped}
					folded={folded && item.id !== next}
				/>
			))}
		</ul>
	)
}
