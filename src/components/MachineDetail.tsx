import {getTranslations} from 'next-intl/server';
import NextLink from 'next/link';
import {Link} from '@/i18n/navigation';
import {JsonLd} from '@/components/JsonLd';
import type {MachineContent} from '@/lib/content';
import {getLocalizedSeo, type AppLocale, localizedPath} from '@/lib/metadata';
import {localizedField} from '@/lib/machine-editor-helpers.mjs';
import {breadcrumbSchema, faqSchema, productSchema} from '@/lib/schema';
import {site} from '@/lib/site';
import {MediaImage} from '@/components/MediaImage';
import {VideoEmbed} from '@/components/VideoEmbed';
import {getMediaManifest, mediaPath} from '@/lib/media';

function FieldText({locale, english, urdu}: {locale: AppLocale; english: string; urdu: string}) {
  const field = localizedField(locale, english, urdu);
  return <span lang={field.lang} dir={field.dir}>{field.text}</span>;
}

export async function MachineDetail({machine, locale, preview = false}: {machine: MachineContent; locale: AppLocale; preview?: boolean}) {
  const {slug} = machine;
  const t = await getTranslations({locale, namespace: 'MachineContent'});
  const name = localizedField(locale, machine.name_en, machine.name_ur).text;
  const summary = localizedField(locale, machine.summary_en, machine.summary_ur).text;
  const faqs = machine.faq.map((item) => ({
    question: localizedField(locale, item.q_en, item.q_ur).text,
    answer: localizedField(locale, item.a_en, item.a_ur).text
  }));
  const breadcrumbName = locale === 'ur' ? 'مشینیں' : 'Machines';
  const breadcrumb = breadcrumbSchema([
    {name: site.name, path: localizedPath(locale, '/')},
    {name: breadcrumbName, path: localizedPath(locale, '/machines')},
    {name, path: localizedPath(locale, `/machines/${slug}`)}
  ]);
  const quote = new URL(site.whatsapp);
  quote.searchParams.set('text', `${t('getQuote')}: ${name}`);
  const mediaManifest = machine.media.length > 0 ? await getMediaManifest('machines', slug) : null;
  const mediaElements = machine.media.flatMap((item, index) => {
    const alt = localizedField(locale, item.alt_en, item.alt_ur).text;
    if ('url' in item) {
      if (item.kind === 'video') return [<VideoEmbed key={item.url} mode={item.youtube_id ? 'youtube' : 'local'}
        title={alt} playLabel={t('playVideo')} poster={item.url} youtubeId={item.youtube_id}
        src={item.youtube_id ? undefined : item.url} />];
      return [<MediaImage key={item.url} url={item.url} width={item.width} height={item.height}
        alt={alt} illustrationLabel={t('illustration')} isIllustration={item.kind === 'illustration'} />];
    }
    if (item.kind === 'video') {
      const posterName = `${item.file.replace(/\.[^.]+$/, '')}-poster.jpg`;
      const posterImage = mediaManifest?.images.find((image) => image.source === posterName);
      const posterVariant = posterImage?.variants.at(-1);
      const poster = posterVariant
        ? mediaPath('machines', slug, posterVariant.file)
        : item.youtube_id
          ? `https://i.ytimg.com/vi/${encodeURIComponent(item.youtube_id)}/hqdefault.jpg`
          : '';
      if (!poster) return [];
      return [(
        <VideoEmbed
          key={`${item.file}-${index}`}
          mode={item.youtube_id ? 'youtube' : 'local'}
          title={alt}
          playLabel={t('playVideo')}
          poster={poster}
          youtubeId={item.youtube_id}
          src={item.youtube_id ? undefined : mediaPath('machines', slug, item.file)}
        />
      )];
    }
    const image = mediaManifest?.images.find((entry) => entry.source === item.file);
    if (!image) return [];
    return [(
      <MediaImage
        key={`${item.file}-${index}`}
        image={image}
        srcPrefix={mediaPath('machines', slug, '')}
        alt={alt}
        illustrationLabel={t('illustration')}
        isIllustration={item.kind === 'illustration'}
      />
    )];
  });

  return (
    <main className="home-shell page-container machine-detail">
      {!preview && <JsonLd data={breadcrumb} />}
      {!preview && machine.status === 'published' && machine.specs.length > 0 && (
        <JsonLd data={productSchema({name, description: summary || getLocalizedSeo(locale, 'machineDetail').description})} />
      )}
      {!preview && machine.status === 'published' && faqs.length > 0 && <JsonLd data={faqSchema(faqs)} />}
      <nav className="machine-detail__breadcrumbs" aria-label={t('breadcrumbs')}>
        {preview ? <NextLink href="/machines">{breadcrumbName}</NextLink> : <Link href="/machines">{breadcrumbName}</Link>}
        <span aria-hidden="true">/</span><FieldText locale={locale} english={machine.name_en} urdu={machine.name_ur} />
      </nav>
      <p className="machine-detail__eyebrow">{t('machineDetail')}</p>
      <h1 className="section-heading__title"><FieldText locale={locale} english={machine.name_en} urdu={machine.name_ur} /></h1>
      {machine.category && <p className="machine-detail__category"><span lang="en" dir="ltr">{machine.category}</span></p>}
      {summary && <p className="machine-list__description"><FieldText locale={locale} english={machine.summary_en} urdu={machine.summary_ur} /></p>}
      <a className="button button--primary machine-detail__quote" href={quote.toString()} data-track="whatsapp_click">{t('getQuote')}</a>

      {mediaElements.length > 0 && (
        <section className="machine-detail__section machine-media" aria-label={t('mediaGallery')}>
          {mediaElements}
        </section>
      )}

      {machine.specs.length > 0 && (
        <section className="machine-detail__section" aria-labelledby="machine-specifications">
          <h2 id="machine-specifications">{t('specifications')}</h2>
          <div className="machine-specs__scroll">
            <table className="machine-specs">
              <tbody>
                {machine.specs.map((spec, index) => (
                  <tr key={`${spec.label_en}-${index}`}>
                    <th scope="row"><FieldText locale={locale} english={spec.label_en} urdu={spec.label_ur} /></th>
                    <td>{spec.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {machine.parts.length > 0 && (
        <section className="machine-detail__section" aria-labelledby="machine-parts">
          <h2 id="machine-parts">{t('parts')}</h2>
          <ul>{machine.parts.map((part) => <li key={part}>{part}</li>)}</ul>
        </section>
      )}

      {machine.faq.length > 0 && (
        <section className="machine-detail__section" aria-labelledby="machine-faq">
          <h2 id="machine-faq">{t('faq')}</h2>
          <div className="machine-faq">
            {machine.faq.map((item, index) => (
              <details key={`${item.q_en}-${index}`}>
                <summary><FieldText locale={locale} english={item.q_en} urdu={item.q_ur} /></summary>
                <p><FieldText locale={locale} english={item.a_en} urdu={item.a_ur} /></p>
              </details>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
