import {getTranslations} from 'next-intl/server';
import {JsonLd} from './JsonLd';
import {contactLinks, site} from '@/lib/site';
import type {AppLocale} from '@/lib/metadata';

export async function ContactDetails({locale}: {locale: AppLocale}) {
  const t = await getTranslations({locale, namespace: 'Contacts'});
  const p = await getTranslations({locale, namespace: 'PublicPages'});
  const address = locale === 'ur' ? site.address_ur || site.address_en : site.address_en;
  const hours = locale === 'ur' ? site.hours_ur || site.hours_en : site.hours_en;
  const organization = {
    '@type': 'Organization', '@id': `${site.url}/#organization`, name: site.name,
    url: site.url, telephone: site.telephone, email: site.email,
    ...(address ? {address: {'@type': 'PostalAddress', streetAddress: address}} : {}),
    ...(site.google_business_url ? {sameAs: [site.google_business_url]} : {})
  };
  return <>
    <JsonLd data={{'@context': 'https://schema.org', ...organization}} />
    <JsonLd data={{'@context': 'https://schema.org', '@type': 'ContactPage',
      url: new URL(locale === 'ur' ? '/ur/contact' : '/contact', site.url).toString(), mainEntity: {'@id': organization['@id']}}} />
    <h1 className="section-heading__title">{p('contact')}</h1>
    <p>{p('contactIntro')}</p>
    <p>{site.name}</p>
    <div className="public-actions">{contactLinks.map(({key, href, labelKey}) =>
      <a className="button button--primary" key={key} href={href} data-track={key === 'whatsapp' ? 'whatsapp_click' : key === 'phone' ? 'phone_click' : 'email_click'}>{t(labelKey)}</a>
    )}</div>
    {contactLinks.filter(({key}) => key !== 'whatsapp').map(({key}) => <p key={key}>{key === 'phone' ? site.telephone : site.email}</p>)}
    {address && <p>{p('address')}: <span lang={locale === 'ur' && site.address_ur ? 'ur' : 'en'} dir={locale === 'ur' && site.address_ur ? 'rtl' : 'ltr'}>{address}</span></p>}
    {hours && <p>{p('hours')}: <span lang={locale === 'ur' && site.hours_ur ? 'ur' : 'en'} dir={locale === 'ur' && site.hours_ur ? 'rtl' : 'ltr'}>{hours}</span></p>}
    {site.google_business_url && <a href={site.google_business_url}>{p('businessProfile')}</a>}
  </>;
}
