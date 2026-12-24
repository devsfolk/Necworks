import {getRouteMetadata, type AppLocale} from '@/lib/metadata';
import {ContactDetails} from '@/components/ContactDetails';

export async function generateMetadata({params}: {params: Promise<{locale: AppLocale}>}) {
  const {locale} = await params;
  return getRouteMetadata(locale, '/contact', 'contact');
}
export default async function ContactPage({params}: {params: Promise<{locale: AppLocale}>}) {
  const {locale} = await params;
  return <main className="home-shell page-container public-page"><ContactDetails locale={locale} /></main>;
}
