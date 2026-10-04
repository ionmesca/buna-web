// The household's members, owners first: a monogram, the name ("(you)" on your own row), the role,
// and for an owner a ⋯ on everyone else with Make owner and Remove from household (each asks first,
// through the action's dialog).
import { useRunAction } from "@/actions"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuIcon,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@/design-system/primitives/dropdown-menu"
import type { MemberRow } from "../data"
import { memberMenu } from "../rules"
import { Group, Monogram, RolePill, Row } from "./parts"

function MemberMenu({
	member,
	items,
}: {
	member: MemberRow
	items: ReturnType<typeof memberMenu>
}) {
	const makeOwner = useRunAction("transfer_ownership")
	const remove = useRunAction("remove_member")
	return (
		<DropdownMenu>
			<DropdownMenuTrigger
				render={<Button variant="quiet" size="icon" aria-label={`${member.displayName} options`} />}
			>
				<Icon name="more" size="md" />
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end">
				<DropdownMenuGroup>
					{items.includes("make_owner") ? (
						<DropdownMenuItem onClick={() => void makeOwner.run({ userId: member.userId })}>
							Make owner
							<DropdownMenuIcon>
								<Icon name="owner" />
							</DropdownMenuIcon>
						</DropdownMenuItem>
					) : null}
					<DropdownMenuItem
						variant="destructive"
						onClick={() => void remove.run({ userId: member.userId })}
					>
						Remove from household
						<DropdownMenuIcon>
							<Icon name="removeCircle" />
						</DropdownMenuIcon>
					</DropdownMenuItem>
				</DropdownMenuGroup>
			</DropdownMenuContent>
		</DropdownMenu>
	)
}

export function MemberList({
	members,
	meId,
	iAmOwner,
}: {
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
						leading={<Monogram name={member.displayName} />}
						title={
							<>
								{member.displayName}
								{isMe ? <span className="text-label-secondary"> (you)</span> : null}
							</>
						}
						trailing={
							<>
								<RolePill role={member.role} />
								{items.length > 0 ? <MemberMenu member={member} items={items} /> : null}
							</>
						}
					/>
				)
			})}
		</Group>
	)
}
