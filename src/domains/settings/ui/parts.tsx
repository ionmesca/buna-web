// Settings' building blocks (native SettingsScaffold / SettingsAtoms): a labelled group of rows on
// a card with an optional footer, the row itself, a link row that runs an action, a role pill and a
// monogram. Loading and error states are in states.tsx, copying in copy.tsx.
import { type ComponentProps, type MouseEvent, type ReactNode, useId } from "react"
import { useRunAction } from "@/actions"
import { cn } from "@/design-system/cn"
import { Icon, type IconName } from "@/design-system/icons/Icon"

export function Group({
	label,
	footer,
	children,
	className,
}: {
	label?: string
	footer?: ReactNode
	children: ReactNode
	className?: string
}) {
	const id = useId()
	return (
		<section aria-labelledby={label ? id : undefined} className={cn("flex flex-col", className)}>
			{label ? (
				<h3 id={id} className="px-lg pb-sm text-group-label text-label-secondary">
					{label}
				</h3>
			) : null}
			<div className="overflow-hidden rounded-card bg-card shadow-[var(--shadow-hairline),var(--shadow-top-light)] [&>*+*]:border-divider [&>*+*]:border-t-(length:--hairline)">
				{children}
			</div>
			{footer ? (
				<p className="px-lg pt-sm text-footnote text-label-secondary text-pretty">{footer}</p>
			) : null}
		</section>
	)
}

export interface RowProps {
	title: ReactNode
	detail?: ReactNode
	value?: ReactNode
	leading?: ReactNode
	trailing?: ReactNode
	className?: string
}

/** One line in a group: what it is, an optional line under it, then its value or control. */
export function Row({ title, detail, value, leading, trailing, className }: RowProps) {
	return (
		<div className={cn("flex min-h-13 items-center gap-md px-lg py-sm", className)}>
			{leading}
			<div className="flex min-w-0 flex-1 flex-col">
				<span className="text-body text-label-primary">{title}</span>
				{detail ? (
					<span className="text-subtitle text-label-secondary text-pretty">{detail}</span>
				) : null}
			</div>
			{value !== undefined ? (
				<span className="tabular shrink-0 text-body text-label-secondary">{value}</span>
			) : null}
			{trailing}
		</div>
	)
}

/** A row whose control sits under the words on a phone and beside them on desktop. */
export function ControlRow({
	title,
	detail,
	control,
}: {
	title: ReactNode
	detail?: ReactNode
	control: ReactNode
}) {
	return (
		<div className="flex flex-col gap-md px-lg py-md desktop:flex-row desktop:items-center">
			<div className="flex min-w-0 flex-1 flex-col">
				<span className="text-body text-label-primary">{title}</span>
				{detail ? (
					<span className="text-subtitle text-label-secondary text-pretty">{detail}</span>
				) : null}
			</div>
			<div className="shrink-0">{control}</div>
		</div>
	)
}

/** The one line under a section's title. */
export function Lede({ children }: { children: ReactNode }) {
	return <p className="px-lg text-subtitle text-label-secondary text-pretty">{children}</p>
}

interface ActionLinkProps extends Omit<ComponentProps<"a">, "href" | "onClick"> {
	href: string
	action: string
	input?: Record<string, unknown>
}

/** A real link whose plain click runs a navigation action (the shell's NavLink, inside the domain). */
export function ActionLink({ href, action, input, ...rest }: ActionLinkProps) {
	const { run } = useRunAction(action)
	const onClick = (event: MouseEvent<HTMLAnchorElement>) => {
		if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
			return
		event.preventDefault()
		void run(input ?? {})
	}
	return <a href={href} onClick={onClick} {...rest} />
}

const ROW_PRESS =
	"outline-offset-[-2px] transition-[background-color] duration-(--dur-hover) ease-out [@media(hover:hover)]:hover:bg-fill-hover active:bg-muted active:duration-0"

/** A row that opens a Settings section. */
export function SectionLinkRow({
	section,
	title,
	icon,
	value,
}: {
	section: string
	title: string
	icon?: IconName
	value?: ReactNode
}) {
	return (
		<ActionLink
			href={`/settings/${section}`}
			action="open_settings_section"
			input={{ section }}
			className={cn("block", ROW_PRESS)}
		>
			<Row
				title={title}
				value={value}
				leading={icon ? <Icon name={icon} size="md" className="text-label-secondary" /> : null}
				trailing={<Icon name="chevronRight" size="sm" className="text-placeholder" />}
			/>
		</ActionLink>
	)
}

export function RolePill({ role }: { role: "owner" | "member" }) {
	return (
		<span className="shrink-0 rounded-capsule bg-muted px-sm py-0.5 text-caption text-label-secondary">
			{role === "owner" ? "Owner" : "Member"}
		</span>
	)
}

export function Monogram({ name, className }: { name: string; className?: string }) {
	return (
		<span
			aria-hidden="true"
			className={cn(
				"grid size-9 shrink-0 place-items-center rounded-full bg-monogram-wash text-subtitle-strong text-monogram-ink",
				className,
			)}
		>
			{name.trim().slice(0, 1).toUpperCase() || "?"}
		</span>
	)
}
