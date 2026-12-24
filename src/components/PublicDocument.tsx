import {getTranslations} from 'next-intl/server';
import {Link} from '@/i18n/navigation';
import {JsonLd} from './JsonLd';
import {SafeMarkdown} from './SafeMarkdown';
import {MediaImage} from './MediaImage';
import {VideoEmbed} from './VideoEmbed';
import {getPublishedMachines} from '@/lib/content';
import {documentTitle, getPublishedDocuments, type DocumentType, type PublicDocument, type Knowledge} from '@/lib/public-documents';
import {documentVisible, publicProjectCustomer} from '@/lib/public-content.mjs';
import {localizedField} from '@/lib/machine-editor-helpers.mjs';
import {getMediaManifest, mediaPath} from '@/lib/media';
import {breadcrumbSchema, faqSchema} from '@/lib/schema';
import {localizedPath, type AppLocale} from '@/lib/metadata';
import {site} from '@/lib/site';

function Text({locale, en, ur}: {locale: AppLocale; en: string; ur: string}) {
  const field = localizedField(locale, en, ur);
  return <span lang={field.lang} dir={field.dir}>{field.text}</span>;
}

export async function DocumentList({type, locale}: {type: DocumentType; locale: AppLocale}) {
  const t = await getTranslations({locale, namespace: 'PublicPages'});
  const items = await getPublishedDocuments(type);
  return <main className="home-shell page-container public-page">
    <h1 className="section-heading__title">{t(type)}</h1>
    {items.length ? <ul className="machine-list">{items.map((item) => {
      const title = documentTitle(item);
      return <li className="machine-list__item" key={item.slug}>
        <Link className="machine-list__link" href={`/${type}/${item.slug}`}>
          <Text locale={locale} {...title} /><span aria-hidden="true">↗</span>
        </Link>
        {(item.summary_en || item.summary_ur) && <p><Text locale={locale} en={item.summary_en} ur={item.summary_ur} /></p>}
      </li>;
    })}</ul> : <p>{t(type + 'Empty')}</p>}
  </main>;
}

async function DocumentMedia({type, slug, items, locale}: {
  type: DocumentType; slug: string; items: Array<NonNullable<Knowledge['cover']>>; locale: AppLocale
}) {
  const manifest = items.some((item) => 'file' in item) ? await getMediaManifest(type, slug) : null;
  return <div className="machine-media">{items.map((item, index) => {
    const alt = localizedField(locale, item.alt_en, item.alt_ur).text;
    const label = locale === 'ur' ? 'وضاحتی خاکہ' : 'Illustration';
    if (item.kind === 'video') {
      const posterSource = 'file' in item ? item.file.replace(/\.[^.]+$/, '') + '-poster.jpg' : '';
      const poster = manifest?.images.find((image) => image.source === posterSource)?.variants.at(-1);
      const posterUrl = 'url' in item ? item.url : poster ? mediaPath(type, slug, poster.file) : '';
      if (!posterUrl && !item.youtube_id) return null;
      return <VideoEmbed key={index} mode={item.youtube_id ? 'youtube' : 'local'} title={alt}
        playLabel={locale === 'ur' ? 'ویڈیو چلائیں' : 'Play video'} poster={posterUrl}
        youtubeId={item.youtube_id} src={!item.youtube_id && 'file' in item ? mediaPath(type, slug, item.file) : undefined} />;
    }
    if ('url' in item) return <MediaImage key={index} url={item.url} width={item.width} height={item.height}
      alt={alt} illustrationLabel={label} isIllustration={item.kind === 'illustration'} />;
    const image = manifest?.images.find((entry) => entry.source === item.file);
    return image ? <MediaImage key={index} image={image} srcPrefix={mediaPath(type, slug, '')}
      alt={alt} illustrationLabel={label} isIllustration={item.kind === 'illustration'} /> : null;
  })}</div>;
}

export async function DocumentDetail({type, item, locale}: {type: DocumentType; item: PublicDocument; locale: AppLocale}) {
  const t = await getTranslations({locale, namespace: 'PublicPages'});
  const title = documentTitle(item);
  const name = localizedField(locale, title.en, title.ur).text;
  const body = localizedField(locale, item.body_en, item.body_ur);
  const related = 'machines_used' in item ? item.machines_used : item.related_machines;
  const machines = related.length ? (await getPublishedMachines()).filter((machine) => related.includes(machine.slug)) : [];
  const faqs = 'faq' in item ? item.faq : [];
  const crumbs = breadcrumbSchema([
    {name: site.name, path: localizedPath(locale, '/')},
    {name: t(type), path: localizedPath(locale, `/${type}`)},
    {name, path: localizedPath(locale, `/${type}/${item.slug}`)}
  ]);
  const article = type === 'knowledge' && documentVisible(item) ? {
    '@context': 'https://schema.org', '@type': 'Article', headline: name,
    ...(item.published_at ? {datePublished: item.published_at} : {}), ...(item.updated_at ? {dateModified: item.updated_at} : {}),
    author: {'@type': 'Organization', name: site.name}, publisher: {'@id': `${site.url}/#organization`},
    mainEntityOfPage: new URL(localizedPath(locale, `/${type}/${item.slug}`), site.url).toString()
  } : null;
  return <main className="home-shell page-container public-page">
    <JsonLd data={crumbs} />
    {article && <JsonLd data={article} />}
    {faqs.length > 0 && <JsonLd data={faqSchema(faqs.map((faq) => ({
      question: localizedField(locale, faq.q_en, faq.q_ur).text,
      answer: localizedField(locale, faq.a_en, faq.a_ur).text
    })))} />}
    <nav className="machine-detail__breadcrumbs"><Link href={`/${type}`}>{t(type)}</Link> / {name}</nav>
    <h1 className="section-heading__title"><Text locale={locale} {...title} /></h1>
    {(item.summary_en || item.summary_ur) && <p className="machine-list__description"><Text locale={locale} en={item.summary_en} ur={item.summary_ur} /></p>}
    {type !== 'projects' && ((item.media?.length ?? 0) > 0 || ('cover' in item && item.cover)) &&
      <DocumentMedia type={type} slug={item.slug} items={item.media?.length ? item.media : 'cover' in item && item.cover ? [item.cover] : []} locale={locale} />}
    {body.text && <div lang={body.lang} dir={body.dir}><SafeMarkdown text={body.text} contentsLabel={t('contents')} /></div>}
    {'machines_used' in item && <>
      <p>{t('customer')}: {item.customer_permission ? publicProjectCustomer(item) ?? t('customerWithheld') : t('customerWithheld')}</p>
      {item.location && <p>{t('location')}: {item.location}</p>}
      {item.year && <p>{t('year')}: {item.year}</p>}
      {item.facts.length > 0 && <div className="machine-specs__scroll"><table className="machine-specs"><tbody>
        {item.facts.map((fact: {label_en: string; label_ur: string; value: string}, index: number) => <tr key={index}><th scope="row"><Text locale={locale} en={fact.label_en} ur={fact.label_ur} /></th><td>{fact.value}</td></tr>)}
      </tbody></table></div>}
      {item.customer_permission && item.media.length > 0 && <DocumentMedia type="projects" slug={item.slug} items={item.media} locale={locale} />}
    </>}
    {faqs.length > 0 && <section className="machine-detail__section"><h2>{t('faq')}</h2>
      {faqs.map((faq, index) => <div key={index}><h3><Text locale={locale} en={faq.q_en} ur={faq.q_ur} /></h3>
        <p><Text locale={locale} en={faq.a_en} ur={faq.a_ur} /></p></div>)}
    </section>}
    {machines.length > 0 && <section className="machine-detail__section"><h2>{t('relatedMachines')}</h2><ul>
      {machines.map((machine) => <li key={machine.slug}><Link href={`/machines/${machine.slug}`}>
        <Text locale={locale} en={machine.name_en} ur={machine.name_ur} /></Link></li>)}
    </ul></section>}
    <Link className="button button--primary" href="/contact" data-track="quote_click">{t('quote')}</Link>
  </main>;
}
