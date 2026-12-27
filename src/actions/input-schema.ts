// An input as the JSON Schema an agent reads. On its own, because zod's converter must stay out of the
// first load (docs/decisions/2026-10-04-int-bundle.md): only the WebMCP bridge and tests import this.
import { toJSONSchema } from "zod/mini"
import type { ActionInput } from "./define"

/** The input as JSON Schema (draft 2020-12). */
export function inputSchemaOf({ input }: { input: ActionInput }): Record<string, unknown> {
	const { $schema: _dialect, ...schema } = toJSONSchema(input, {
		target: "draft-2020-12",
		io: "input",
	})
	return schema
}
