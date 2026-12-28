// An owner's invites by link: "Create invite link" mints a 7-day link and copies it, and an invite
// an agent got ready waits above it for the same tap. Each pending
// link shows its last eight characters and how long it has left, with Copy and Revoke. A member
// never sees this group (the backend refuses them the list).
import { type ActionResult, useRunAction } from "@/actions"
import { cn } from "@/design-system/cn"
import { Avatar } from "@/design-system/components/Avatar"
import { IconButton } from "@/design-system/components/IconButton"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import type { InviteRow, PreparedInviteRow } from "../data"
import { inviteExpiryLabel, inviteLink, shortToken } from "../rules"
import { copyText } from "./copy"
import { Group, Row, TRAILING_ICON } from "./parts"

const linkFor = (token: string) => inviteLink(location.origin, token)

async function copyNewLink(result: ActionResult) {
	if (!result.ok) return
	const { inviteUrl } = result.data as { inviteUrl: string }
	await copyText(new URL(inviteUrl, location.origin).href, "Link copied")
}

function PreparedInvite({ invite }: { invite: PreparedInviteRow }) {
	const confirm = useRunAction("confirm_prepared_invite")
	const dismiss = useRunAction("dismiss_prepared_invite")
	return (
		<Row
			leading={<Avatar name={invite.name} />}
			title={invite.name}
			detail={`Prepared by ${invite.preparedBy}${invite.preparedFor ? ` for ${invite.preparedFor}` : ""}`}
			trailing={
				<span className={cn("flex shrink-0 items-center gap-sm", TRAILING_ICON)}>
					<Button
						size="sm"
						variant="affirmative"
						disabled={confirm.pending || dismiss.pending}
						aria-label={`Create link for ${invite.name}`}
						onClick={async () => copyNewLink(await confirm.run({ id: invite.id }))}
					>
						Create link
					</Button>
					<IconButton
						aria-label={`Dismiss invite for ${invite.name}`}
						icon="close"
						register="content"
						disabled={confirm.pending || dismiss.pending}
						onClick={() => void dismiss.run({ id: invite.id })}
					/>
				</span>
			}
		/>
	)
}

function CreateInvite() {
	const { run, pending } = useRunAction("invite_member")
	const create = async () => copyNewLink(await run({}))
	return (
		<Button
			variant="row"
			onClick={create}
			disabled={pending}
			className="min-h-13 justify-start gap-md text-body"
		>
			<Icon name="link" size="md" className="text-label-secondary" />
			<span className="flex-1">Create invite link</span>
		</Button>
	)
}

function InviteLine({ invite, now }: { invite: InviteRow; now: number }) {
	const revoke = useRunAction("revoke_invite")
	// Each row's buttons name their link, so a list of them reads apart.
	const ending = `ending ${invite.token.slice(-8)}`
	return (
		<Row
			leading={<Icon name="link" size="md" className="text-label-secondary" />}
			title={<span className="tabular font-mono">{shortToken(invite.token)}</span>}
			detail={inviteExpiryLabel(invite.expiresAt, now)}
			trailing={
				<span className={cn("flex shrink-0 items-center", TRAILING_ICON)}>
					<IconButton
						aria-label={`Copy invite link ${ending}`}
						icon="copy"
						register="content"
						onClick={() => void copyText(linkFor(invite.token), "Link copied")}
					/>
					<IconButton
						aria-label={`Revoke invite ${ending}`}
						icon="close"
						register="content"
						onClick={() => void revoke.run({ token: invite.token })}
					/>
				</span>
			}
		/>
	)
}

/** The shopping list's own link, which any member can pass on. Resetting it shuts everybody out. */
export function ShoppingLink({ householdId }: { householdId: string }) {
	const reset = useRunAction("reset_shopping_link")
	return (
		<Group label="Shopping list link" footer="Anyone with the link can check things off.">
			<Button
				variant="row"
				disabled={reset.pending}
				onClick={() => void reset.run({ householdId })}
				className="min-h-13 justify-start gap-md text-body"
			>
				<Icon name="link" size="md" className="text-label-secondary" />
				<span className="flex-1">Reset link</span>
			</Button>
		</Group>
	)
}

export function InviteList({
	invites,
	prepared = [],
	now,
}: {
	invites: InviteRow[]
	prepared?: PreparedInviteRow[]
	now: number
}) {
	return (
		<Group label="Invites" footer="Anyone with a link joins as a member.">
			{prepared.map((invite) => (
				<PreparedInvite key={invite.id} invite={invite} />
			))}
			<CreateInvite />
			{invites.map((invite) => (
				<InviteLine key={invite.token} invite={invite} now={now} />
			))}
		</Group>
	)
}
