// Settings' building blocks (native SettingsScaffold / SettingsAtoms): a labelled group of rows on
// a card with an optional footer, the row itself, a link row that runs an action and a role pill.
// Loading and error states are in states.tsx, copying in copy.tsx.
import {
	type ComponentProps,
	createContext,
	type MouseEvent,
	type ReactNode,
	useContext,
	useId,
} from "react"
import { useRunAction } from "@/actions"
import { cn } from "@/design-system/cn"
import { Icon, type IconName } from "@/design-system/icons/Icon"

/** What a group's heading sits under: the page's title (2, a phone), or a section's within it (3). */
export const GroupLevel = createContext<2 | 3>(3)

/** A group's heading, or with `inside` one within a group, at the level the page asks for. */
export function GroupHeading({ inside, ...rest }: ComponentProps<"h3"> & { inside?: boolean }) {
	const level = useContext(GroupLevel) + (inside ? 1 : 0)
	const Heading = `h${level}` as "h2" | "h3" | "h4"
	return <Heading {...rest} />
}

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
				<GroupHeading id={id} className="px-lg pb-sm text-group-label text-label-secondary">
					{label}
				</GroupHeading>
			) : null}
			<div className="card-surface overflow-hidden [&>*+*]:border-divider [&>*+*]:border-t-(length:--hairline)">
				{children}
			</div>
			{footer ? (
				<p className="px-lg pt-sm text-footnote text-label-secondary text-pretty">{footer}</p>
			) : null}
		</section>
	)
}

/** Pulls a 44 px icon button out by its own inset, so its glyph ends where a value or › does. */
export const TRAILING_ICON = "-mr-md"

export interface RowProps {
	title: ReactNode
	detail?: ReactNode
	value?: ReactNode
	leading?: ReactNode
	/** A value or a control. An icon button here takes TRAILING_ICON. */
	trailing?: ReactNode
	className?: string
	/** Whose rows a right-click or a long press on it opens (PointerMenu around the group). */
	menuFor?: string
}

/** One line in a group: what it is, an optional line under it, then its value or control. */
export function Row({ title, detail, value, leading, trailing, className, menuFor }: RowProps) {
	return (
		<div
			data-menu-for={menuFor}
			className={cn("flex min-h-13 items-center gap-md px-lg py-sm", className)}
		>
			{leading}
			{/* Beside a value the title keeps its words, and the value gives way. */}
			<div
				className={cn(
					"flex flex-1 flex-col",
					value === undefined ? "min-w-0 [overflow-wrap:anywhere]" : "min-w-min",
				)}
			>
				<span className="text-body text-label-primary">{title}</span>
				{detail ? (
					<span className="text-footnote text-label-secondary text-pretty">{detail}</span>
				) : null}
			</div>
			{value !== undefined ? (
				<span className="tabular truncate text-body text-label-secondary">{value}</span>
			) : null}
			{trailing}
		</div>
	)
}

/** A row whose control sits under the words on a phone, and beside them on desktop where the card has
 *  room for both. */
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
		<div className="@container/row px-lg py-md">
			<div className="flex flex-col gap-md desktop:@min-[22rem]/row:flex-row desktop:@min-[22rem]/row:items-center">
				<div className="flex min-w-0 flex-1 flex-col">
					<span className="text-body text-label-primary">{title}</span>
					{detail ? (
						<span className="text-footnote text-label-secondary text-pretty">{detail}</span>
					) : null}
				</div>
				<div className="shrink-0 empty:hidden">{control}</div>
			</div>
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

export const ROW_CHEVRON = <Icon name="chevronRight" size="sm" className="text-placeholder" />

/** A row that opens a Settings section. */
export function SectionLinkRow({
	section,
	title,
	icon,
	value,
	destructive = false,
}: {
	section: string
	title: string
	icon?: IconName
	value?: ReactNode
	destructive?: boolean
}) {
	return (
		<ActionLink
			href={`/settings/${section}`}
			action="open_settings_section"
			input={{ section }}
			className="press-row block outline-offset-[-2px]"
		>
			<Row
				title={destructive ? <span className="text-error-ink">{title}</span> : title}
				value={value}
				leading={
					icon ? (
						<Icon
							name={icon}
							size="md"
							className={destructive ? "text-error-ink" : "text-label-secondary"}
						/>
					) : null
				}
				trailing={ROW_CHEVRON}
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
