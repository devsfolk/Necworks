import {z} from 'zod';
import {getPublicSupabaseClient} from '@/lib/supabase/public';

const hostnamePattern = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)(?:\.(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?))*$/i;
const eventSchema = z.object({
  name: z.enum(['page_view', 'machine_view', 'whatsapp_click', 'phone_click', 'email_click', 'quote_click', 'language_switch', 'machine_tab_click']),
  path: z.string().min(1).max(200).startsWith('/').regex(/^\/[a-z0-9/_-]*$/i),
  label: z.string().max(80).regex(/^[a-z0-9]+(?:[-_][a-z0-9]+)*$/i).optional(),
  lang: z.enum(['en', 'ur']),
  referrer_host: z.string().max(100).regex(hostnamePattern).nullable().optional()
}).strict();

const noContent = () => new Response(null, {status: 204});

async function readBodyUnderLimit(request: Request) {
  const contentLength = Number(request.headers.get('content-length'));
  if (Number.isFinite(contentLength) && contentLength > 1024) return null;
  if (!request.body) return null;

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const {done, value} = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > 1024) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder('utf-8', {fatal: true}).decode(bytes);
}

function getDevice(userAgent: string) {
  if (/ipad|tablet|kindle|silk|playbook|android(?!.*mobile)/i.test(userAgent)) return 'tablet' as const;
  if (/mobile|iphone|ipod|android.*mobile|windows phone/i.test(userAgent)) return 'mobile' as const;
  return 'desktop' as const;
}

export async function POST(request: Request) {
  try {
    const rawBody = await readBodyUnderLimit(request);
    if (!rawBody) return noContent();
    const parsedJson: unknown = JSON.parse(rawBody);
    const parsed = eventSchema.safeParse(parsedJson);
    if (!parsed.success || parsed.data.path.startsWith('/admin') || parsed.data.path.startsWith('/ur/admin')) return noContent();

    const supabase = getPublicSupabaseClient();
    if (!supabase) return noContent();

    const countryHeader = request.headers.get('x-vercel-ip-country')?.trim();
    const country = countryHeader && /^[a-z]{2}$/i.test(countryHeader) ? countryHeader.toUpperCase() : null;
    const userAgent = request.headers.get('user-agent') ?? '';
    await supabase.from('events').insert({
      name: parsed.data.name,
      path: parsed.data.path,
      label: parsed.data.label ?? null,
      country,
      referrer_host: parsed.data.referrer_host ?? null,
      lang: parsed.data.lang,
      device: getDevice(userAgent)
    });
  } catch {
    // Collection is best-effort and always responds with no content.
  }
  return noContent();
}
