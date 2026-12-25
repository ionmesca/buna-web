// The household's members, owners first: photo, name ("(you)" on your own row) and email, the role,
// and for an owner a ⋯ on everyone else with Make owner and Remove from household (each asks first,
// through the action's dialog).
import { useRunAction } from "@/actions"
import { AdaptiveMenu, type MenuRow } from "@/design-system/components/AdaptiveMenu"
import { Avatar } from "@/design-system/components/Avatar"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import type { MemberRow } from "../data"
import { memberMenu } from "../rules"
import { Group, RolePill, Row, TRAILING_ICON } from "./parts"

function MemberMenu({
	householdId,
	member,
	items,
}: {
	/** The household on screen: the question is about it, whatever becomes default meanwhile. */
	householdId: string
	member: MemberRow
	items: ReturnType<typeof memberMenu>
}) {
	const makeOwner = useRunAction("transfer_ownership")
	const remove = useRunAction("remove_member")
	const rows: MenuRow[] = []
	if (items.includes("make_owner"))
		rows.push({
			label: "Make owner",
			icon: "owner",
			onSelect: () => void makeOwner.run({ householdId, userId: member.userId }),
		})
	rows.push({
		label: "Remove from household",
		icon: "removeCircle",
		destructive: true,
		onSelect: () => void remove.run({ householdId, userId: member.userId }),
	})
	return (
		<AdaptiveMenu
			label={member.displayName}
			align="end"
			sections={[{ rows }]}
			trigger={
				<Button
					variant="quiet"
					size="icon"
					className={TRAILING_ICON}
					aria-label={`${member.displayName} options`}
				>
					<Icon name="more" size="md" />
				</Button>
			}
		/>
	)
}

export function MemberList({
	householdId,
	members,
	meId,
	iAmOwner,
}: {
	householdId: string
	members: MemberRow[]
	meId: string | null
	iAmOwner: boolean
}) {
	return (
		<Group label="Members">
			{members.map((member) => {
				const items = meId ? memberMenu(member, { meId, iAmOwner }) : []
				const isMe = member.userId === meId
				return (
					<Row
						key={member.userId}
						className="min-h-16"
						leading={<Avatar name={member.displayName} photo={member.image} />}
						title={
							<span className="block truncate font-medium">
								{member.displayName}
								{isMe ? (
									<span className="font-normal text-footnote text-label-secondary"> (you)</span>
								) : null}
							</span>
						}
						detail={
							member.email ? <span className="block truncate">{member.email}</span> : undefined
						}
						trailing={
							<>
								<RolePill role={member.role} />
								{items.length > 0 ? (
									<MemberMenu householdId={householdId} member={member} items={items} />
								) : null}
							</>
						}
					/>
				)
			})}
		</Group>
	)
}
