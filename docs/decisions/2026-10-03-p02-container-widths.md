# `w-`, `max-w-`, `min-w-` and `basis-` keep the stock container widths

- Date: 2026-10-03 (P0.2)
- Context: Tailwind resolves those utilities through `--spacing-*` before `--container-*`. The native spacing
  names (`xs`…`xl`) therefore made `max-w-xl` 20px and shadcn's `sm:max-w-lg` 16px.
- Decision: The generator emits `--width-*`, `--min-width-*`, `--max-width-*` and `--flex-basis-*` for `xs`…`xl`
  with the stock rems (20, 24, 28, 32, 36). Padding, margin, gap, inset, height and size keep the native spacing.
  A browser test pins both meanings.
- Consequence: `max-w-md` is 28rem as everywhere else. For a width equal to a native spacing step, write
  `w-(--spacing-md)`.
