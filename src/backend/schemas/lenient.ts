// Tolerant shapes the edge parses share.
import { z } from "zod/mini"

/** An array whose bad elements are dropped instead of failing the whole read. */
export function lenientArray<T extends z.ZodMiniType>(element: T) {
	return z.pipe(
		z.catch(z.array(z.unknown()), []),
		z.transform((items) =>
			items.flatMap((item) => {
				const parsed = element.safeParse(item)
				return parsed.success ? [parsed.data as z.output<T>] : []
			}),
		),
	)
}
