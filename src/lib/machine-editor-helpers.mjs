export function slugFromName(name) {
  return name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

export function karachiDateToIso(date) {
  if (!date) return undefined;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Invalid publish date.');
  const value = new Date(`${date}T00:00:00+05:00`);
  if (!Number.isFinite(value.getTime()) || isoToKarachiDate(value.toISOString()) !== date) throw new Error('Invalid publish date.');
  return value.toISOString();
}

export function isoToKarachiDate(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: 'Asia/Karachi', year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(date);
  const part = (type) => parts.find((entry) => entry.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

export function localizedField(locale, english, urdu) {
  if (locale === 'ur' && urdu?.trim()) return {text: urdu, lang: 'ur', dir: 'rtl'};
  return {text: english, lang: 'en', dir: 'ltr'};
}

/** @template {{value: string}} T @param {T[]} specs @returns {T[]} */
export function filterEmptySpecs(specs) {
  return specs.filter((spec) => spec.value.trim());
}

export function isMachineVisible(machine, now = Date.now()) {
  return machine.status === 'published' && (!machine.published_at || Date.parse(machine.published_at) <= now);
}
