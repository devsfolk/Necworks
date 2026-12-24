import {getTranslations} from 'next-intl/server';
import {getRouteMetadata, type AppLocale} from '@/lib/metadata';
import {PartsRequestForm} from '@/components/PartsRequestForm';

export async function generateMetadata({params}: {params: Promise<{locale: AppLocale}>}) {
  const {locale} = await params;
  return getRouteMetadata(locale, '/parts', 'parts');
}
export default async function PartsPage({params}: {params: Promise<{locale: AppLocale}>}) {
  const {locale} = await params;
  const t = await getTranslations({locale, namespace: 'PublicPages'});
  return <main className="home-shell page-container public-page">
    <h1 className="section-heading__title">{t('parts')}</h1><p>{t('partsIntro')}</p>
    <PartsRequestForm />
  </main>;
}
