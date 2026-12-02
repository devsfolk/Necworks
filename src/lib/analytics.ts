import {sendGAEvent} from '@next/third-parties/google';

export const analyticsEventNames = [
  'page_view',
  'machine_view',
  'whatsapp_click',
  'phone_click',
  'email_click',
  'quote_click',
  'language_switch',
  'machine_tab_click'
] as const;

export type AnalyticsEventName = (typeof analyticsEventNames)[number];
export type AnalyticsEventProps = {label?: string};

function getReferrerHost() {
  if (typeof document === 'undefined' || !document.referrer) return undefined;
  try {
    return new URL(document.referrer).hostname.slice(0, 100);
  } catch {
    return undefined;
  }
}

export function trackEvent(name: AnalyticsEventName, props?: AnalyticsEventProps) {
  const label = props?.label;
  if (label !== undefined && !/^[a-z0-9]+(?:[-_][a-z0-9]+)*$/.test(label)) return;

  const safeProps = label ? {label} : undefined;
  // Event props may contain only non-personal labels such as machine slugs.
  // Event labels are slug-like identifiers only; no contact or visitor data is accepted.
  if (process.env.NODE_ENV === 'development') {
    console.debug('[analytics]', name, safeProps ?? {});
    return;
  }

  if (process.env.NODE_ENV !== 'production' || typeof window === 'undefined') return;

  if (window.dataLayer) sendGAEvent('event', name, safeProps ?? {});

  const payload = JSON.stringify({
    name,
    path: window.location.pathname,
    ...(safeProps ?? {}),
    lang: document.documentElement.lang === 'ur' ? 'ur' : 'en',
    referrer_host: getReferrerHost() ?? null
  });
  const body = new Blob([payload], {type: 'application/json'});
  if (typeof navigator.sendBeacon === 'function' && navigator.sendBeacon('/api/track', body)) return;

  void fetch('/api/track', {
    method: 'POST',
    headers: {'content-type': 'application/json'},
    body: payload,
    keepalive: true
  }).catch(() => undefined);
}
