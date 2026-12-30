"use client";

/**
 * Runs once while the server's HTML loads. When React renders this in the browser after a link click,
 * the script could never run, so it is marked as plain text there. See the Next.js guide "Preventing flash".
 */
export function InlineScript({ html }: { html: string }) {
  return <script type={typeof window === "undefined" ? "text/javascript" : "text/plain"} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: html }} />;
}
