/** Public profile URL for a Codeforces handle on this site. */
export function profileUrl(handle: string): string {
  return `${window.location.origin}/u/${encodeURIComponent(handle)}`;
}

/** Copies text to the clipboard, with a fallback for older/insecure contexts. */
export async function copyText(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    return;
  } catch {
    /* fall through to the legacy path */
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  const ok = document.execCommand('copy');
  ta.remove();
  if (!ok) throw new Error('Copy failed');
}

/** Sheet link that scrolls to (and highlights) one problem. */
export function sheetLinkFor(problemId: string): string {
  return `/sheet#problem-${problemId}`;
}
