import {visibilityMessage} from '@/lib/public-content.mjs';

export function VisibilityCheck({item, paths = []}: {
  item: {status: 'draft' | 'published'; published_at?: string | null}; paths?: string[]
}) {
  return <aside className="admin-notice" aria-label="Visibility check">
    <strong>Visibility check</strong>
    <p>{visibilityMessage(item, paths)}</p>
  </aside>;
}
