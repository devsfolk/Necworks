import WebSocket from 'ws';

// Node 20 has no native WebSocket. Supabase initializes Realtime even for REST queries.
export const serverRealtime = {
  transport: /** @type {import('@supabase/supabase-js').WebSocketLikeConstructor} */ (
    /** @type {unknown} */ (globalThis.WebSocket ?? WebSocket)
  )
};
