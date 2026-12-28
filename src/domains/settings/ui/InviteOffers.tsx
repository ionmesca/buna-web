// "Waiting for you": invites addressed to this person's email that signing up did not join (native
// invite-offers-waiting-for-you). Join makes that household theirs, after the server says so.
import { useRunAction } from "@/actions"
import { Avatar } from "@/design-system/components/Avatar"
import { Button } from "@/design-system/primitives/button"
import type { InviteOfferRow } from "../data"
import { inviteExpiryLabel } from "../rules"
import { Group, ROW_BUTTON, RolePill, Row } from "./parts"

function Offer({ offer, now }: { offer: InviteOfferRow; now: number }) {
	const { run, pending } = useRunAction("accept_invite_offer")
	return (
		<Row
			wraps
			leading={<Avatar name={offer.householdName} />}
			title={offer.householdName}
			detail={`${offer.inviterName} invited you · ${inviteExpiryLabel(offer.expiresAt, now)}`}
			trailing={
				<span className="flex shrink-0 items-center gap-sm">
					<RolePill role={offer.role} />
					<Button
						size="sm"
						variant="affirmative"
						className={ROW_BUTTON}
						disabled={pending}
						aria-label={pending ? `Joining ${offer.householdName}` : `Join ${offer.householdName}`}
						onClick={() => void run({ token: offer.token })}
					>
						{pending ? "Joining" : "Join"}
					</Button>
				</span>
			}
		/>
	)
}

export function InviteOffers({ offers, now }: { offers: InviteOfferRow[]; now: number }) {
	if (offers.length === 0) return null
	return (
		<Group label="Waiting for you" footer="Signing up joined you to your newest invite only.">
			{offers.map((offer) => (
				<Offer key={offer.token} offer={offer} now={now} />
			))}
		</Group>
	)
}
