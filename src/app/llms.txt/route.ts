import {site, publicSections} from '@/lib/site';
import {getPublishedMachines} from '@/lib/content';

export const revalidate = 300;

export async function GET() {
  const machines = await getPublishedMachines();
  const lines = [
    `# ${site.name}`,
    '',
    site.llmsDescription,
    '',
    '## Main sections',
    ...publicSections.map(({path, key}) => `- ${key}: ${new URL(path, site.url).toString()}`),
    '',
    '## Machines',
    ...machines.map(({slug, name_en}) => `- ${name_en}: ${new URL(`/machines/${slug}`, site.url).toString()}`)
  ];
  return new Response(`${lines.join('\n')}\n`, {
    headers: {'Content-Type': 'text/plain; charset=utf-8'}
  });
}
