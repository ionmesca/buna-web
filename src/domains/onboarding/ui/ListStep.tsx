// "One list for the house" (prototype v5 › list): the groceries the first plan put on the shared
// Shopping list, each with the dinner it is for. "See my plan" lands on Plan; inviting the next
// person at the table is the quiet second choice (Settings › Household).
import { SkeletonGate, SkeletonRow } from "@/design-system/components/Skeleton"
import { useHouseList } from "../data"
import { Frame, PrimaryButton, SecondaryButton } from "./Frame"

export interface ListStepProps {
	/** The first other person at the table, for "Invite Sam". */
	invitee?: string
	onBack: () => void
	onFinish: () => void
	onInvite: () => void
}

const SKELETON = (
	<div className="flex flex-col gap-sm">
		<SkeletonRow />
		<SkeletonRow />
		<SkeletonRow />
	</div>
)

export function ListStep({ invitee, onBack, onFinish, onInvite }: ListStepProps) {
	const list = useHouseList()
	const items = list.status === "ready" ? list.data.filter((item) => !item.checked) : []
	return (
		<Frame
			title={
				<>
					One list for the <span className="text-brand">house</span>
				</>
			}
			titleText="One list for the house"
			step={{ at: 3, of: 3 }}
			onBack={onBack}
			primary={<PrimaryButton onClick={onFinish}>See my plan</PrimaryButton>}
			secondary={
				<SecondaryButton onClick={onInvite}>
					{invitee ? `Invite ${invitee}` : "Invite someone"}
				</SecondaryButton>
			}
		>
			{list.status === "error" ? (
				<div role="alert" className="flex flex-col items-start gap-md">
					<p className="text-body text-label-primary">Couldn’t load the list.</p>
					<SecondaryButton
						className="w-auto bg-muted px-lg text-label-primary"
						onClick={list.retry}
					>
						Retry
					</SecondaryButton>
				</div>
			) : (
				<SkeletonGate loading={list.status === "loading"} skeleton={SKELETON}>
					{items.length === 0 ? (
						<p className="text-body text-label-secondary">
							Groceries for planned dinners land here.
						</p>
					) : (
						<ul aria-label="Groceries" className="flex flex-col divide-y divide-separator">
							{items.map((item) => (
								<li key={item.id} className="flex min-h-12 flex-col justify-center py-sm">
									<span className="text-row-title text-label-primary">{item.name}</span>
									{item.recipes.length > 0 ? (
										<span className="text-subtitle text-label-secondary">
											For {item.recipes.join(", ")}
										</span>
									) : null}
								</li>
							))}
						</ul>
					)}
				</SkeletonGate>
			)}
		</Frame>
	)
}
