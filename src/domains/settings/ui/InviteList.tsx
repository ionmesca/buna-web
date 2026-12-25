// An owner's invites by link: "Create invite link" mints a 7-day link and copies it; each pending
// link shows its last eight characters and how long it has left, with Copy and Revoke. A member
// never sees this group (the backend refuses them the list).
import { useRunAction } from "@/actions"
import { cn } from "@/design-system/cn"
import { IconButton } from "@/design-system/components/IconButton"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import type { InviteRow } from "../data"
import { inviteExpiryLabel, inviteLink, shortToken } from "../rules"
import { copyText } from "./copy"
import { Group, Row, TRAILING_ICON } from "./parts"

const linkFor = (token: string) => inviteLink(location.origin, token)

function CreateInvite() {
	const { run, pending } = useRunAction("invite_member")
	const create = async () => {
		const result = await run({})
		if (!result.ok) return
		const { inviteUrl } = result.data as { inviteUrl: string }
		await copyText(new URL(inviteUrl, location.origin).href, "Invite link copied")
	}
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
						onClick={() => void copyText(linkFor(invite.token), "Invite link copied")}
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

export function InviteList({ invites, now }: { invites: InviteRow[]; now: number }) {
	return (
		<Group label="Invites" footer="Anyone with a link joins as a member.">
			<CreateInvite />
			{invites.map((invite) => (
				<InviteLine key={invite.token} invite={invite} now={now} />
			))}
		</Group>
	)
}
