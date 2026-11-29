// The shape every live read takes, framework-free (React reads it with useSyncExternalStore).

/** A value that changes over time. `subscribe` starts the work; the last unsubscribe stops it. */
export interface Observed<S> {
	get(): S
	subscribe(listener: () => void): () => void
}
