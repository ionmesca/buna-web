// The people of the household under its name, owners first: photo, name ("(you)" on your own row) and
// email, who the owner is, and for an owner a ⋯ on everyone else with Make owner and Remove from household
// (each asks first, through the action's dialog).
import { useRunAction } from "@/actions"
import { cn } from "@/design-system/cn"
import { AdaptiveMenu, type MenuRow } from "@/design-system/components/AdaptiveMenu"
import { Avatar } from "@/design-system/components/Avatar"
import { PointerMenu } from "@/design-system/components/PointerMenu"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import type { MemberRow } from "../data"
import { memberMenu } from "../rules"
import { Group, RolePill, Row, TRAILING_ICON } from "./parts"

/** What an owner can do about a member. `householdId` is the household on screen: the question is about
 *  it, whatever becomes default meanwhile. */
function useMemberMenu(householdId: string) {
	const makeOwner = useRunAction("transfer_ownership")
	const remove = useRunAction("remove_member")
	return (member: MemberRow, items: ReturnType<typeof memberMenu>): MenuRow[] => {
		if (items.length === 0) return []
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
		return rows
	}
}

function MemberMenu({ name, rows }: { name: string; rows: MenuRow[] }) {
	return (
		<AdaptiveMenu
			label={name}
			align="end"
			sections={[{ rows }]}
			trigger={
				<Button
					variant="quiet"
					size="icon"
					className={cn("row-more", TRAILING_ICON)}
					aria-label={`${name} options`}
				>
					<Icon name="more" size="md" />
				</Button>
			}
		/>
	)
}

export function MemberList({
	household,
	members,
	meId,
	iAmOwner,
}: {
	household: { id: string; name: string }
	members: MemberRow[]
	meId: string | null
	iAmOwner: boolean
}) {
	const menuOf = useMemberMenu(household.id)
	const rowsFor = (member: MemberRow) =>
		menuOf(member, meId ? memberMenu(member, { meId, iAmOwner }) : [])
	const sectionsFor = (id: string) => {
		const member = members.find((each) => each.userId === id)
		const rows = member ? rowsFor(member) : []
		return rows.length > 0 ? [{ rows }] : []
	}
	const someMenu = members.some((member) => rowsFor(member).length > 0)
	return (
		<PointerMenu sectionsFor={sectionsFor}>
			<Group label={household.name}>
				{members.map((member) => {
					const rows = rowsFor(member)
					const isMe = member.userId === meId
					return (
						<Row
							key={member.userId}
							menuFor={member.userId}
							leading={
								<Avatar name={member.displayName} photo={member.image} picture={member.picture} />
							}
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
									{member.role === "owner" ? <RolePill role={member.role} /> : null}
									{rows.length > 0 ? (
										<MemberMenu name={member.displayName} rows={rows} />
									) : (
										// Where the others' ⋯ waits for the pointer, so owners stand in one column.
										<span
											aria-hidden="true"
											className={cn(
												"hidden w-(--touch-target)",
												TRAILING_ICON,
												someMenu && "desktop:block",
											)}
										/>
									)}
								</>
							}
						/>
					)
				})}
			</Group>
		</PointerMenu>
	)
}
