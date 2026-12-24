import {notFound} from 'next/navigation';
import {documentTitle, getDocument, getDocuments, type DocumentType} from './public-documents';
import {localizedField} from './machine-editor-helpers.mjs';
import {createPageMetadata, getLocalizedSeo, type AppLocale} from './metadata';

export async function documentParams(type: DocumentType) {
  return (await getDocuments(type)).map(({slug}) => ({slug}));
}

export async function documentMetadata(type: DocumentType, locale: AppLocale, slug: string) {
  const item = await getDocument(type, slug);
  if (!item) notFound();
  const title = documentTitle(item);
  const name = localizedField(locale, title.en, title.ur).text;
  const summary = localizedField(locale, item.summary_en, item.summary_ur).text;
  const fallback = getLocalizedSeo(locale, type === 'knowledge' ? 'knowledgeDetail' : type === 'industries' ? 'industryDetail' : 'projectDetail');
  return createPageMetadata({
    locale, pathname: `/${type}/${slug}`, title: `${name} | ${fallback.title.split(' | ').at(-1)}`,
    description: summary || fallback.description,
    robots: item.status === 'draft' ? {index: false, follow: false} : undefined
  });
}
