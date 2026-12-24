import type {MetadataRoute} from 'next';
import {getPublishedMachines} from '@/lib/content';
import {localizedPath} from '@/lib/metadata';
import {publicSections, site} from '@/lib/site';
import {getPublishedDocuments} from '@/lib/public-documents';

export const revalidate = 300;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const machines = await getPublishedMachines();
  const types = ['knowledge', 'industries', 'projects'] as const;
  const documents = await Promise.all(types.map(async (type) =>
    (await getPublishedDocuments(type)).map(({slug}) => `/${type}/${slug}`)));
  const paths = [
    ...publicSections.map(({path}) => path),
    ...machines.map(({slug}) => `/machines/${slug}`),
    ...documents.flat()
  ];
  return paths.map((path) => {
    const englishUrl = new URL(localizedPath('en', path), site.url).toString();
    const urduUrl = new URL(localizedPath('ur', path), site.url).toString();
    return {
      url: englishUrl,
      alternates: {languages: {en: englishUrl, ur: urduUrl, 'x-default': englishUrl}}
    };
  });
}
