// Settings' building blocks (native SettingsScaffold / SettingsAtoms): a labelled group of rows on
// a card with an optional footer, the row itself, a link row that runs an action, numbered steps and a role pill.
// Loading and error states are in states.tsx, copying in copy.tsx.
import { type ComponentProps, type MouseEvent, type ReactNode, useId } from "react"
import { useRunAction } from "@/actions"
import { cn } from "@/design-system/cn"
import { StepNumber } from "@/design-system/components/StepNumber"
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
				<h2 id={id} className="px-xs pb-sm text-label-primary text-section">
					{label}
				</h2>
			) : null}
			<div className="card-surface overflow-hidden [&>*+*]:border-divider [&>*+*]:border-t-(length:--hairline)">
				{children}
			</div>
			{footer ? (
				<p className="px-xs pt-sm text-footnote text-label-secondary text-pretty">{footer}</p>
			) : null}
		</section>
	)
}

/** A row's height: a thumb's on a phone. */
export const ROW_HEIGHT = "min-h-16 desktop:min-h-14"

/** Pulls a 44 px icon button out by its own inset, so its glyph ends where a value or › does and it makes no
 *  row taller. */
export const TRAILING_ICON = "-my-xs -mr-md"

/** A button in a row: a thumb's on a phone, small on the desktop. */
export const ROW_BUTTON = "min-h-(--touch-target) shrink-0 desktop:min-h-8"

export interface RowProps {
	title: ReactNode
	detail?: ReactNode
	value?: ReactNode
	leading?: ReactNode
	/** A value or a control. An icon button here takes TRAILING_ICON. */
	trailing?: ReactNode
	/** What stands at its end takes a line of its own where the words have no room beside it. */
	wraps?: boolean
	className?: string
	/** Whose rows a right-click or a long press on it opens (PointerMenu around the group). */
	menuFor?: string
}

/** One line in a group: what it is, an optional line under it, then its value or control. */
export function Row(props: RowProps) {
	const { title, detail, value, leading, trailing, wraps, className, menuFor } = props
	return (
		<div
			data-menu-for={menuFor}
			className={cn(
				"flex items-center gap-md px-lg py-sm",
				wraps && "flex-wrap justify-end gap-y-xs",
				ROW_HEIGHT,
				className,
			)}
		>
			{leading}
			{/* Beside a value the title keeps its words, and the value gives way. */}
			<div
				className={cn(
					"flex flex-1 flex-col",
					wraps && "basis-24",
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

/** The one line under a page's title. */
export function Lede({ children }: { children: ReactNode }) {
	return <p className="px-xs text-subtitle text-label-secondary text-pretty">{children}</p>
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

/** A row that opens a page of Settings. */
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

/** What to do, one after the other, each with its number. */
export function StepList({ steps }: { steps: string[] }) {
	return (
		<ol className="flex flex-col gap-lg">
			{steps.map((step, index) => (
				<li key={step} className="flex gap-md text-body text-label-primary">
					<StepNumber className="self-start">{index + 1}</StepNumber>
					<span className="min-w-0 flex-1 text-pretty">{step}</span>
				</li>
			))}
		</ol>
	)
}

export function RolePill({ role }: { role: "owner" | "member" }) {
	return (
		<span className="shrink-0 rounded-capsule bg-muted px-sm py-0.5 text-caption text-label-secondary">
			{role === "owner" ? "Owner" : "Member"}
		</span>
	)
}
