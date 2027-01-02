/** Letters in the longest piece that can't be broken over two lines; a hyphen ends one, and stays on it. What
 *  shows a name makes this much room for it, so that no word breaks in the middle. */
export const longestWord = (...texts: string[]) =>
	Math.max(1, ...texts.flatMap((text) => text.split(/\s+|(?<=-)/)).map((word) => [...word].length))
