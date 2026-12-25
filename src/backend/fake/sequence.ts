// The numbers the demo puts in the ids it makes for runs, undos and dishes. In the browser and in tests
// a module counter is enough. The self-hosted backend (self-host/) runs these rules in a fresh module
// on every call, so the counters start again each time; it sets a random prefix per call to keep the
// ids apart.
let prefix = ""

/** `n`, or `n` with the current prefix in front: `"7"`, or `"k3f9a2_7"`. */
export const sequenced = (n: number | string): string => `${prefix}${n}`

/** For a host only: the prefix for ids made until the next call. */
export function setSequencePrefix(value: string): void {
	prefix = value
}
