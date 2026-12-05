import { cn } from "@/lib/utils";

/**
 * A signature picture standing on its line. It takes no room of its own (the parent is
 * `relative`, the picture sits just above it), so a line with and without one lay out alike.
 * The white paper around a scanned signature disappears into the page.
 */
export function SignatureImage({ src, className }: { src?: string | null; className?: string }) {
  if (!src) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- signed links to private storage
    <img src={src} alt="" className={cn("pointer-events-none absolute bottom-full left-1/2 w-auto max-w-full -translate-x-1/2 object-contain mix-blend-multiply", className)} />
  );
}
