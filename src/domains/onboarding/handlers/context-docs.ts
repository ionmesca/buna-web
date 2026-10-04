// Appending to one household context document the safe way: read it with its version, decide what
// to add from what is already there, write with that version, and on a version conflict (someone
// wrote in between) read and decide once more. Shared by onboarding's handlers.
import { type ActionContext, type Done, fromWrite } from "@/actions"
import { api, readWriteResult } from "@/backend"
import { type ContextDoc, contextDocsSchema } from "@/backend/schemas/onboarding"

type Kind = ContextDoc["kind"]

async function readDoc(ctx: ActionContext, kind: Kind): Promise<ContextDoc> {
	const docs = contextDocsSchema.parse(await ctx.backend.query(api.context.docs.read_context, {}))
	return docs.docs.find((doc) => doc.kind === kind) ?? { kind, content: "", version: 1 }
}

/**
 * Appends what `addition` returns for the current content (null: nothing to add). Returns null when
 * the document already held everything, else the write's Done.
 */
export async function appendToDoc(
	ctx: ActionContext,
	kind: Kind,
	addition: (content: string) => string | null,
): Promise<Done | null> {
	for (let attempt = 0; attempt < 2; attempt++) {
		const doc = await readDoc(ctx, kind)
		const text = addition(doc.content)
		if (text === null) return null
		const raw = await ctx.backend.mutation(api.context.docs.update_context, {
			doc: kind,
			expectedVersion: doc.version,
			operations: [{ op: "append", text }],
		})
		const result = readWriteResult(raw)
		if (result.ok || result.code !== "version_conflict" || attempt === 1)
			return fromWrite(raw, "Saved")
	}
	return null
}
