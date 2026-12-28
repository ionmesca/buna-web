// A domain refusal as the backend throws it: a ConvexError whose data is `{ code, message }`, and
// `details` where the refusal names more (a used-up allowance says which one).
import { ConvexError } from "convex/values"

export function fakeDomainError(
	code: string,
	message: string,
	details?: Record<string, string | number>,
): ConvexError<{
	code: string
	message: string
	details?: Record<string, string | number>
}> {
	return new ConvexError({ code, message, ...(details ? { details } : {}) })
}
