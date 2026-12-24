import {getTranslations} from 'next-intl/server';
import {getRouteMetadata, type AppLocale} from '@/lib/metadata';
import {site} from '@/lib/site';

export async function generateMetadata({params}: {params: Promise<{locale: AppLocale}>}) {
  const {locale} = await params;
  return getRouteMetadata(locale, '/privacy', 'privacy');
}
export default async function PrivacyPage({params}: {params: Promise<{locale: AppLocale}>}) {
  const {locale} = await params;
  const t = await getTranslations({locale, namespace: 'PublicPages'});
  return <main className="home-shell page-container public-page">
    <h1 className="section-heading__title">{t('privacy')}</h1>
    <p>{t('privacyAnalytics')}</p><p>{t('privacyCounter')}</p><p>{t('privacyContact')}</p>
    <p>{t('privacyQuestions')} <a href={`mailto:${site.email}`} data-track="email_click">{site.email}</a></p>
  </main>;
}
