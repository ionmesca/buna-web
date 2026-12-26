# shadcn/ui in its Base UI flavour, restyled with Buna tokens

Status: superseded by ADR 0017, 2026-12-25 (accepted 2026-10-03)

Shared primitives are shadcn/ui source, added by the shadcn CLI in its Base UI flavour
(`components.json` style `base-nova`, imports from `@base-ui/react`) into `src/design-system/primitives`,
then restyled with Buna's semantic tokens, Figtree and Phosphor. shadcn's variable names survive only as
`var()` aliases of Buna roles; the stock colour blocks, the `.dark` variant, lucide icons and the stock
look are removed. Phosphor is imported only in `src/design-system/icons`; primitives use `<Icon>`.
One headless library only: no Radix, Sonner or vaul (Base UI has its own toast and drawer). The design
system is a leaf module and has a story per component, run as a test with axe.
