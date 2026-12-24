import type {Metadata} from 'next';
import {getTranslations} from 'next-intl/server';
import {Link} from '@/i18n/navigation';
import {JsonLd} from '@/components/JsonLd';
import {getPublishedMachines} from '@/lib/content';
import {localizedField, slugFromName} from '@/lib/machine-editor-helpers.mjs';
import {getRouteMetadata, type AppLocale, localizedPath} from '@/lib/metadata';
import {breadcrumbSchema} from '@/lib/schema';
import {site} from '@/lib/site';

export const revalidate = 300;

export async function generateMetadata({params}: {params: Promise<{locale: AppLocale}>}): Promise<Metadata> {
  const {locale} = await params;
  return getRouteMetadata(locale, '/machines', 'machines');
}

export default async function MachinesPage({params}: {params: Promise<{locale: AppLocale}>}) {
  const {locale} = await params;
  const [machines, t] = await Promise.all([
    getPublishedMachines(),
    getTranslations({locale, namespace: 'MachineContent'})
  ]);
  const heading = locale === 'ur' ? 'مشینیں' : 'Machines';
  const groups = new Map<string, typeof machines>();
  for (const machine of machines) {
    const category = machine.category.trim() || 'Other';
    groups.set(category, [...(groups.get(category) ?? []), machine]);
  }
  const crumbs = breadcrumbSchema([
    {name: site.name, path: localizedPath(locale, '/')},
    {name: heading, path: localizedPath(locale, '/machines')}
  ]);

  return (
    <main className="home-shell page-container">
      <JsonLd data={crumbs} />
      <h1 className="section-heading__title">{heading}</h1>
      <p className="machine-list__description">{t('machineListDescription')}</p>
      {machines.length ? (
        [...groups].map(([category, entries]) => (
          <section className="machine-category" key={category} id={`category-${slugFromName(category) || 'other'}`}>
          <h2 lang="en" dir="ltr">{category}</h2>
          <ul className="machine-list">
          {entries.map((machine) => (
            <li className="machine-list__item" key={machine.slug}>
              <Link href={`/machines/${machine.slug}`} className="machine-list__link">
                <span lang={localizedField(locale, machine.name_en, machine.name_ur).lang}
                  dir={localizedField(locale, machine.name_en, machine.name_ur).dir}>
                  {localizedField(locale, machine.name_en, machine.name_ur).text}
                </span>
                <span aria-hidden="true">↗</span>
              </Link>
              {localizedField(locale, machine.summary_en, machine.summary_ur).text && (
                <p lang={localizedField(locale, machine.summary_en, machine.summary_ur).lang}
                  dir={localizedField(locale, machine.summary_en, machine.summary_ur).dir}>
                  {localizedField(locale, machine.summary_en, machine.summary_ur).text}
                </p>
              )}
            </li>
          ))}
          </ul>
          </section>
        ))
      ) : <p>{locale === 'ur' ? 'مشینیں جلد آ رہی ہیں' : 'Machines coming soon'}</p>}
    </main>
  );
}
