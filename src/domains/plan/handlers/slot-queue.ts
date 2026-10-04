// Plan writes to one meal run one after another (native overlay rule 5): feedback and un-cook
// must land after the cook they depend on, and two dishes of one dinner share one document. A
// failed write never blocks the next one.
const chains = new Map<string, Promise<unknown>>()

export function onSlot<T>(key: string, run: () => Promise<T>): Promise<T> {
	const prior = chains.get(key) ?? Promise.resolve()
	const next = prior.then(run)
	const tail = next.then(
		() => undefined,
		() => undefined,
	)
	chains.set(key, tail)
	void tail.then(() => {
		if (chains.get(key) === tail) chains.delete(key)
	})
	return next
}
