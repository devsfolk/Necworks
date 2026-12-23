import type {Metadata} from 'next';
import {notFound} from 'next/navigation';
import {MachineDetail} from '@/components/MachineDetail';
import {getMachine, getAllMachines} from '@/lib/content';
import {localizedField} from '@/lib/machine-editor-helpers.mjs';
import {createPageMetadata, getLocalizedSeo, type AppLocale} from '@/lib/metadata';

type RouteProps = {params: Promise<{locale: AppLocale; slug: string}>};

export const revalidate = 300;
export const dynamicParams = true;

export async function generateStaticParams() {
  return (await getAllMachines()).map(({slug}) => ({slug}));
}

export async function generateMetadata({params}: RouteProps): Promise<Metadata> {
  const {locale, slug} = await params;
  const machine = await getMachine(slug);
  if (!machine) notFound();
  const fallback = getLocalizedSeo(locale, 'machineDetail');
  const name = localizedField(locale, machine.name_en, machine.name_ur).text;
  const summary = localizedField(locale, machine.summary_en, machine.summary_ur).text;
  return createPageMetadata({
    locale, pathname: `/machines/${slug}`,
    title: `${name} | ${fallback.title.split(' | ').at(-1)}`,
    description: summary || fallback.description,
    robots: machine.status === 'draft' ? {index: false, follow: false} : undefined
  });
}

export default async function MachinePage({params}: RouteProps) {
  const {locale, slug} = await params;
  const machine = await getMachine(slug);
  if (!machine) notFound();
  return <MachineDetail machine={machine} locale={locale} />;
}
