/**
 * What a timer is called where it shows, on one line: "Soften onion and pepper" is "Soften onion".
 * The recipe keeps the whole name, and so do screen readers and notifications. The catalog and the
 * iPhone app use the same rule and the same list of cases, timer-names.json (buna-catalog
 * site/lib/recipes/timer-name.ts). Pure.
 */

const LONGEST = 20
/** What stands before the name and not in it: "Optional", "Step 3:", "For the sauce:". */
const BEFORE = /^(?:\(optional\)|optional\b|(?:step|day)\s+\d+\s*:|for\s+[^:]*:)[\s:,]*/i
/** "In a hot oven, bake the bread" is about the bread. */
const WHERE = /^(?:after|at|before|in|on|once|when|while|with|without)\s[^,]*,\s+(?=\S+\s)/i
/** Words that begin what a name can do without: "with the lid on", "until golden". */
const TAIL =
	/\s(?:after|and|as|at|before|between|by|during|for|from|if|in|into|of|on|onto|or|over|per|stirring|then|through|to|under|until|when|while|with|without)\s/gi
/** German, French, Italian, Spanish, Portuguese: "in" may stand before the verb, so nothing goes. */
const ELSEWHERE = /\b(?:der|das|den|dem|le|les|la|il|lo|el|los|las|une|un|uma|di|du|al|à)\b/i

export function shortTimerName(name: string): string {
	const whole = name.trim().replace(/\s+/g, " ")
	if (whole.length <= LONGEST || ELSEWHERE.test(whole)) return whole
	let short = whole.replace(BEFORE, "")
	while (/\([^()]*\)/.test(short)) short = short.replace(/\s*\([^()]*\)/g, "")
	// Not the comma in "1,5 hours" or the colon in "18:30".
	short = short.replace(WHERE, "").replace(/(?:[,;:]| [–—-])(?=\s|$).*$/, "")
	if (short.length > LONGEST) short = short.replace(/\sthe(?=\s)/gi, "")
	while (short.length > LONGEST) {
		const tail = [...short.matchAll(TAIL)].at(-1)
		// "Simmer until the potato is tender" cut to "Simmer" would say nothing.
		if (!tail || !short.slice(0, tail.index).includes(" ")) break
		short = short.slice(0, tail.index)
	}
	short = short.trim()
	// One word, "Bring broth" without its boil, or "By hand" without what is done by hand.
	if (!short.includes(" ") || /^(?:bring|by|in|on|with)\s/i.test(short)) return whole
	return short.charAt(0).toUpperCase() + short.slice(1)
}

/**
 * The names as they show together, by whole name. Two that would end up the same ("Bake loaf with
 * the lid on", "Bake loaf without the lid") both show whole.
 */
export function shownTimerNames(names: readonly string[]): ReadonlyMap<string, string> {
	const whole = [...new Set(names)]
	const short = whole.map((name) => shortTimerName(name).toLowerCase())
	return new Map(
		whole.map((name, i) => {
			const alone = short.indexOf(short[i] ?? "") === short.lastIndexOf(short[i] ?? "")
			return [name, alone ? shortTimerName(name) : name]
		}),
	)
}
