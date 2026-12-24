import {getRouteMetadata, type AppLocale} from '@/lib/metadata';
import {DocumentList} from '@/components/PublicDocument';

export const revalidate = 300;
export async function generateMetadata({params}: {params: Promise<{locale: AppLocale}>}) {
  const {locale} = await params;
  return getRouteMetadata(locale, '/industries', 'industries');
}
export default async function Page({params}: {params: Promise<{locale: AppLocale}>}) {
  const {locale} = await params;
  return <DocumentList type="industries" locale={locale} />;
}
