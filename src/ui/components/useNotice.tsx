import { useEffect, useState } from 'preact/hooks';
import { MESSAGE_MS } from '../../bridge';

/** A short reason over the lower edge of a screen; toasts would lie under the dialog. */
export function useNotice() {
  const [notice, setNotice] = useState<{ text: string } | null>(null);
  useEffect(() => {
    if (!notice) {
      return;
    }
    const timer = window.setTimeout(() => setNotice(null), MESSAGE_MS);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const element = (
    <div class="screen-notice" role="status">
      {notice && <span>{notice.text}</span>}
    </div>
  );
  return { element, show: (text: string) => setNotice({ text }) };
}
