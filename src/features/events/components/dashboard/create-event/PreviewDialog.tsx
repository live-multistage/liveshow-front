import type { PreviewDialogProps } from './types';

// ponytail: contract stub from Task 0; its track replaces the body, never the props.
export function PreviewDialog({ open, children }: PreviewDialogProps) {
  if (!open) return null;
  return <section data-testid="stub-PreviewDialog">{children}</section>;
}
