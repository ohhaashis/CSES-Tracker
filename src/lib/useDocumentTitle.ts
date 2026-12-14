import { useEffect } from 'react';

/** Sets the tab title to "<title> · CSES Tracker". */
export function useDocumentTitle(title: string | null) {
  useEffect(() => {
    document.title = title ? `${title} · CSES Tracker` : 'CSES Tracker';
  }, [title]);
}
