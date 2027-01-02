// Web addresses inside plain text, such as a recipe's step: what is a link, and the site's name to show for
// it. Only http and https. One that could pass for another site (letters that only look like Latin ones, a
// name before an @) stays the text it is.

/** An address ends before a space, a bracket it didn't open, or the punctuation of the sentence it stands in. */
export const WEB_ADDRESS =
	/\bhttps?:\/\/(?:[^\s<>()[\]“”‘’…]|\([^\s<>()[\]“”‘’…]*\))*(?:[^\s<>()[\]“”‘’….,;:!?'"]|\([^\s<>()[\]“”‘’…]*\))/gi

export type TextPart = { text: string } | { href: string; site: string }

function linkOf(address: string): TextPart {
	if (!URL.canParse(address)) return { text: address }
	const { href, host, hostname, username, password } = new URL(address)
	if (username || password || /(?:^|\.)xn--/.test(hostname)) return { text: address }
	const site = host.replace(/^www\./, "")
	return /^[\p{L}\p{N}]/u.test(site) ? { href, site } : { text: address }
}

/** The words and the links in them, in order. */
export function linksIn(text: string): TextPart[] {
	const parts: TextPart[] = []
	let end = 0
	for (const { 0: address, index } of text.matchAll(WEB_ADDRESS)) {
		if (index > end) parts.push({ text: text.slice(end, index) })
		parts.push(linkOf(address))
		end = index + address.length
	}
	if (end < text.length) parts.push({ text: text.slice(end) })
	return parts
}

/** The text as it reads with each site's name for its address. */
export const withSites = (text: string) =>
	linksIn(text)
		.map((part) => ("href" in part ? part.site : part.text))
		.join("")
