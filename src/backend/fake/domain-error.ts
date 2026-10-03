// A domain refusal as the backend throws it: a ConvexError whose data is `{ code, message }`.
import { ConvexError } from "convex/values"

export function fakeDomainError(
	code: string,
	message: string,
): ConvexError<{
	code: string
	message: string
}> {
	return new ConvexError({ code, message })
}
