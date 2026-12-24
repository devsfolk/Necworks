import {getPublishedDocuments} from '@/lib/public-documents';
import {escapeXml} from '@/lib/public-content.mjs';
import {site} from '@/lib/site';

export const revalidate = 300;

export async function GET() {
  const articles = await getPublishedDocuments('knowledge');
  const items = articles.map((article) => {
    const url = new URL(`/knowledge/${article.slug}`, site.url).toString();
    const date = article.published_at ? `<pubDate>${new Date(article.published_at).toUTCString()}</pubDate>` : '';
    return `<item><title>${escapeXml(article.title_en)}</title><link>${escapeXml(url)}</link><guid isPermaLink="true">${escapeXml(url)}</guid><description>${escapeXml(article.summary_en)}</description>${date}</item>`;
  });
  const xml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${escapeXml(site.name)} Knowledge</title><link>${escapeXml(new URL('/knowledge', site.url).toString())}</link><description>Knowledge articles from ${escapeXml(site.name)}</description><language>en</language>${items.join('')}</channel></rss>`;
  return new Response(xml, {headers: {'Content-Type': 'application/rss+xml; charset=utf-8'}});
}
