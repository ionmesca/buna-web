// A reply's Markdown as React nodes (markdown.ts parses; nothing here renders HTML from a string).
import { Fragment, type ReactNode, useMemo } from "react"
import { cn } from "@/design-system/cn"
import { type Block, closeMarks, type Inline, parseMarkdown } from "../markdown"
import { ChatLink } from "./ChatLink"

/** Words as they are written: each fades in once, where it stands. A word that changes is a new one. */
const written = (text: string, key: string) =>
	text.split(/(\s+)/).map((word, index) =>
		word.trim() ? (
			// biome-ignore lint/suspicious/noArrayIndexKey: a word is where it stands and what it says
			<span key={`${key}w${index}${word}`} className="chat-word">
				{word}
			</span>
		) : (
			word
		),
	)

function inline(nodes: Inline[], live: boolean, key = ""): ReactNode[] {
	return nodes.map((node, index) => {
		const k = `${key}${index}`
		switch (node.kind) {
			case "text":
				return live ? <Fragment key={k}>{written(node.text, k)}</Fragment> : node.text
			case "break":
				return <br key={k} />
			case "code":
				return (
					<code key={k} className="rounded-xs bg-muted px-1 font-mono text-[0.92em]">
						{node.text}
					</code>
				)
			case "link":
				return (
					<ChatLink key={k} href={node.href}>
						{node.text}
					</ChatLink>
				)
			case "strong":
				return (
					<strong key={k} className="font-semibold">
						{inline(node.children, live, `${k}.`)}
					</strong>
				)
			default:
				return <em key={k}>{inline(node.children, live, `${k}.`)}</em>
		}
	})
}

/** The air above a block: a heading opens a part, a list carries on the one before it. */
function airOf(block: Block, before: Block | undefined): string {
	if (!before) return ""
	if (block.kind === "heading") return "mt-lg"
	if (before.kind === "heading") return "mt-xs"
	if (block.kind === "list" && before.kind === "list" && (block.nested || before.nested))
		return "mt-xs"
	return "mt-sm"
}

/**
 * `lead` opens the first block (Chat's screen-reader "Buna, "), `trail` closes the last (the
 * streaming caret), so both read and sit inline with the words. `live` while the reply is written:
 * its words fade in as they appear. Lines stop at a reading measure.
 */
export function Markdown({
	text,
	lead,
	trail,
	live = false,
}: {
	text: string
	lead?: ReactNode
	trail?: ReactNode
	live?: boolean
}) {
	const blocks = useMemo(() => parseMarkdown(live ? closeMarks(text) : text), [text, live])
	// Marks only, so far: the caret keeps the first line's place.
	if (blocks.length === 0) return <p>{trail}</p>
	const last = blocks.length - 1
	return (
		<div className="max-w-(--measure-prose) [overflow-wrap:anywhere]">
			{blocks[0]?.kind === "list" ? lead : null}
			{blocks.map((block, index) => {
				const key = `b${index}`
				const air = airOf(block, blocks[index - 1])
				const end = index === last ? trail : null
				if (block.kind !== "list") {
					const Tag = block.kind === "heading" ? "h2" : "p"
					return (
						<Tag
							key={key}
							className={cn(
								air,
								block.kind === "heading" && "text-balance",
								block.kind === "heading" &&
									(block.level === 1 ? "font-bold text-[1.18em]" : "font-semibold text-[1.06em]"),
							)}
						>
							{index === 0 ? lead : null}
							{inline(block.children, live)}
							{end}
						</Tag>
					)
				}
				const List = block.ordered ? "ol" : "ul"
				return (
					<List
						key={key}
						{...(block.start === undefined ? {} : { start: block.start })}
						className={cn(
							"flex flex-col gap-xs marker:text-label-secondary",
							block.ordered ? "list-decimal marker:tabular-nums" : "list-disc",
							block.nested ? "ps-12" : "ps-6",
							air,
						)}
					>
						{block.items.map((item, i) => (
							// biome-ignore lint/suspicious/noArrayIndexKey: list items have no identity of their own
							<li key={i} className="ps-1">
								{inline(item, live)}
								{i === block.items.length - 1 ? end : null}
							</li>
						))}
					</List>
				)
			})}
		</div>
	)
}
