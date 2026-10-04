// A reply's Markdown as React nodes (markdown.ts parses; nothing here renders HTML from a string).
import type { ReactNode } from "react"
import { type Inline, parseMarkdown } from "../markdown"
import { ChatLink } from "./ChatLink"

function inline(nodes: Inline[], key = ""): ReactNode[] {
	return nodes.map((node, index) => {
		const k = `${key}${index}`
		switch (node.kind) {
			case "text":
				return node.text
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
						{inline(node.children, `${k}.`)}
					</strong>
				)
			default:
				return <em key={k}>{inline(node.children, `${k}.`)}</em>
		}
	})
}

/**
 * `lead` opens the first paragraph (Chat's screen-reader "Buna, "), `trail` closes the last (the
 * streaming caret), so both read and sit inline with the words.
 */
export function Markdown({
	text,
	lead,
	trail,
}: {
	text: string
	lead?: ReactNode
	trail?: ReactNode
}) {
	const blocks = parseMarkdown(text)
	const last = blocks.length - 1
	return (
		<div className="flex flex-col gap-sm">
			{blocks[0]?.kind === "list" ? lead : null}
			{blocks.map((block, index) => {
				const key = `b${index}`
				if (block.kind === "paragraph")
					return (
						<p key={key}>
							{index === 0 ? lead : null}
							{inline(block.children)}
							{index === last ? trail : null}
						</p>
					)
				const List = block.ordered ? "ol" : "ul"
				return (
					<List
						key={key}
						className={
							block.ordered ? "list-decimal ps-6" : "list-disc ps-6 marker:text-label-secondary"
						}
					>
						{block.items.map((item, i) => (
							// biome-ignore lint/suspicious/noArrayIndexKey: list items have no identity of their own
							<li key={i} className="ps-1">
								{inline(item)}
							</li>
						))}
					</List>
				)
			})}
		</div>
	)
}
