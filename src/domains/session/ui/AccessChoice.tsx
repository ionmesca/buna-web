// How much a tool in a terminal may do with this person's Buna.
import { Icon } from "@/design-system/icons/Icon"

const ACCESS = [
	{
		value: "full",
		label: "Full access",
		detail: "Can read and update planning, shopping, pantry, and recipes.",
	},
	{
		value: "readonly",
		label: "Read-only",
		detail: "Can inspect calendar, shopping, and household data but cannot write.",
	},
] as const
export type Access = (typeof ACCESS)[number]["value"]

export function AccessChoice({
	value,
	onChange,
}: {
	value: Access
	onChange(access: Access): void
}) {
	return (
		<fieldset className="flex flex-col gap-1.5">
			<legend className="mb-1.5 text-subtitle-strong text-label-primary">Access level</legend>
			{ACCESS.map((option) => (
				<label
					key={option.value}
					className="flex cursor-pointer items-center justify-between gap-md rounded-row px-md py-sm shadow-hairline has-focus-visible:outline-2 has-focus-visible:outline-focus-ring"
				>
					<input
						type="radio"
						name="access"
						value={option.value}
						checked={value === option.value}
						onChange={() => onChange(option.value)}
						className="peer sr-only"
					/>
					<span className="flex flex-col">
						<span className="text-row-title text-label-primary">{option.label}</span>
						<span className="text-footnote text-label-secondary">{option.detail}</span>
					</span>
					<Icon name="check" className="invisible text-selection-mark peer-checked:visible" />
				</label>
			))}
		</fieldset>
	)
}
