import {notFound} from 'next/navigation';
import {DocumentDetail} from '@/components/PublicDocument';
import {getDocument} from '@/lib/public-documents';
import {documentMetadata, documentParams} from '@/lib/document-routes';
import type {AppLocale} from '@/lib/metadata';

type Props = {params: Promise<{locale: AppLocale; slug: string}>};
export const revalidate = 300;
export const dynamicParams = true;
export async function generateStaticParams() { return documentParams('industries'); }
export async function generateMetadata({params}: Props) {
  const {locale, slug} = await params;
  return documentMetadata('industries', locale, slug);
}
export default async function Page({params}: Props) {
  const {locale, slug} = await params;
  const item = await getDocument('industries', slug);
  if (!item) notFound();
  return <DocumentDetail type="industries" item={item} locale={locale} />;
}
