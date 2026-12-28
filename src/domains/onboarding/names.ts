// Whether a new name in the sentence is somebody who sat here before, spelled or called another way.
import { seatKey } from "./rules"

const plain = (name: string) => seatKey(name).normalize("NFD").replace(/\p{M}/gu, "")

/** One letter more, less or another. */
function isOneOff(a: string, b: string): boolean {
	if (a.length > b.length) return isOneOff(b, a)
	const at = [...a].findIndex((letter, index) => letter !== b[index])
	if (at < 0) return b.length - a.length <= 1
	return a.slice(a.length === b.length ? at + 1 : at) === b.slice(at + 1)
}

function isAlike(a: string, b: string): boolean {
	const [one, other] = [plain(a), plain(b)]
	if (one === other) return true
	if (Math.min(one.length, other.length) < 3) return false
	return one.startsWith(other) || other.startsWith(one) || isOneOff(one, other)
}

/** The new name and the old one: "Léo" for Leo; "Noah and Ida" for the two that were Kid 1 and Kid 2. As
 *  many gone as new are the same people called by other names: what is known about somebody then stays in
 *  sight, where it can be taken off, instead of getting lost. */
export function calledNow(
	gone: readonly string[],
	fresh: readonly string[],
): Array<{ now: string; old: string }> {
	const pairs: Array<{ now: string; old: string }> = []
	const left = [...gone]
	const unknown = fresh.filter((now) => {
		const at = left.findIndex((old) => isAlike(old, now))
		if (at < 0) return true
		pairs.push({ now, old: String(left.splice(at, 1)[0]) })
		return false
	})
	if (left.length !== unknown.length) return pairs
	return [...pairs, ...unknown.map((now, index) => ({ now, old: String(left[index]) }))]
}
