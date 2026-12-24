import Link from 'next/link';
import {requireAdmin} from '@/lib/supabase/server';

type SummaryRow = {
  day: string;
  name: string;
  path: string | null;
  label: string | null;
  country: string | null;
  referrer_host: string | null;
  lang: string | null;
  device: string | null;
  event_count: number | string;
};
type BarItem = {label: string; count: number};
type DashboardProps = {searchParams: Promise<{days?: string | string[]}>};

function countOf(row: SummaryRow) {
  return Number(row.event_count) || 0;
}

function sumEvents(rows: SummaryRow[], names: string[]) {
  return rows.reduce((sum, row) => sum + (names.includes(row.name) ? countOf(row) : 0), 0);
}

function groupRows(rows: SummaryRow[], selectLabel: (row: SummaryRow) => string | null, include: (row: SummaryRow) => boolean = () => true) {
  const counts = new Map<string, number>();
  for (const row of rows) {
    if (!include(row)) continue;
    const label = selectLabel(row);
    if (!label) continue;
    counts.set(label, (counts.get(label) ?? 0) + countOf(row));
  }
  return [...counts].map(([label, count]) => ({label, count})).sort((left, right) => right.count - left.count);
}

function makeDailyViews(rows: SummaryRow[], days: number): BarItem[] {
  const counts = new Map<string, number>();
  for (const row of rows) {
    if (row.name !== 'page_view') continue;
    counts.set(row.day, (counts.get(row.day) ?? 0) + countOf(row));
  }
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  return Array.from({length: days}, (_, index) => {
    const date = new Date(today);
    date.setUTCDate(today.getUTCDate() - (days - index - 1));
    const key = date.toISOString().slice(0, 10);
    return {label: key, count: counts.get(key) ?? 0};
  });
}

function BarList({items, emptyText = 'No data yet.'}: {items: BarItem[]; emptyText?: string}) {
  if (!items.length) return <p className="admin-empty-list">{emptyText}</p>;
  const max = Math.max(...items.map(({count}) => count), 1);
  return (
    <ul className="admin-bar-list">
      {items.map(({label, count}) => (
        <li key={label}>
          <div className="admin-bar-list__row"><span>{label}</span><span>{count.toLocaleString('en')}</span></div>
          <div className="admin-bar"><span style={{width: `${Math.max(count === 0 ? 0 : 3, count / max * 100)}%`}} /></div>
        </li>
      ))}
    </ul>
  );
}

function AnalyticsList({title, items}: {title: string; items: BarItem[]}) {
  return (
    <section className="admin-panel admin-list-panel">
      <h2>{title}</h2>
      <BarList items={items} />
    </section>
  );
}

export default async function AdminDashboardPage({searchParams}: DashboardProps) {
  const params = await searchParams;
  const requestedDays = Array.isArray(params.days) ? params.days[0] : params.days;
  const parsedDays = Number(requestedDays);
  const days = [7, 30, 90].includes(parsedDays) ? parsedDays : 30;

  const supabase = await requireAdmin();
  const {data, error} = await supabase.rpc('events_summary', {days});
  const rows = error ? [] : (data ?? []) as SummaryRow[];
  const pageViews = sumEvents(rows, ['page_view']);
  const machineViews = sumEvents(rows, ['machine_view']);
  const contactClicks = sumEvents(rows, ['whatsapp_click', 'phone_click', 'email_click', 'quote_click']);
  const topPages = groupRows(rows, (row) => row.path, (row) => row.name === 'page_view').slice(0, 8);
  const topMachines = groupRows(rows, (row) => row.label, (row) => row.name === 'machine_view').slice(0, 8);
  const topCountries = groupRows(rows, (row) => row.country, (row) => row.name === 'page_view').slice(0, 8);
  const topReferrers = groupRows(rows, (row) => row.referrer_host || 'Direct', (row) => row.name === 'page_view').slice(0, 8);
  const languageSplit = ['en', 'ur'].map((lang) => ({label: lang, count: sumEvents(rows.filter((row) => row.lang === lang), ['page_view'])}));
  const deviceSplit = ['mobile', 'desktop', 'tablet'].map((device) => ({label: device, count: sumEvents(rows.filter((row) => row.device === device), ['page_view'])}));
  const dailyViews = makeDailyViews(rows, days);

  return (
    <main className="admin-dashboard page-container">
      <header className="admin-dashboard__header">
        <div>
          <p className="admin-eyebrow">National Engineering Co.</p>
          <h1>Analytics dashboard</h1>
          <p>Read-only event summary for the last {days} days.</p>
        </div>
        <form action="/admin/logout" method="post"><button className="admin-button admin-button--outline" type="submit">Log out</button></form>
      </header>

      <nav className="admin-range" aria-label="Date range">
        {[7, 30, 90].map((range) => (
          <a key={range} href={`/admin?days=${range}`} aria-current={range === days ? 'page' : undefined} className={range === days ? 'is-active' : ''}>{range} days</a>
        ))}
      </nav>

      {error ? <p className="admin-error" role="alert">Analytics could not be loaded. Check the Supabase setup and try again.</p> : rows.length === 0 ? <p className="admin-notice" role="status">No analytics data yet.</p> : null}

      <section className="admin-metrics" aria-label="Event totals">
        <article className="admin-panel admin-metric"><h2>Page views</h2><p>{pageViews.toLocaleString('en')}</p></article>
        <article className="admin-panel admin-metric"><h2>Machine views</h2><p>{machineViews.toLocaleString('en')}</p></article>
        <article className="admin-panel admin-metric"><h2>Contact clicks</h2><p>{contactClicks.toLocaleString('en')}</p></article>
      </section>

      <div className="admin-lists">
        <AnalyticsList title="Top pages" items={topPages} />
        <AnalyticsList title="Top machines" items={topMachines} />
        <AnalyticsList title="Top countries" items={topCountries} />
        <AnalyticsList title="Top referrers" items={topReferrers} />
        <AnalyticsList title="Language split" items={languageSplit} />
        <AnalyticsList title="Device split" items={deviceSplit} />
        <section className="admin-panel admin-list-panel admin-daily-views">
          <h2>Daily page views</h2>
          <BarList items={dailyViews} />
        </section>
      </div>

      <p className="admin-google-link"><a href="https://analytics.google.com" target="_blank" rel="noopener noreferrer">Open Google Analytics ↗</a></p>
      <section className="admin-panel admin-list-panel admin-help">
        <h2>Help</h2>
        <p>Git content is the default. Dashboard content overrides it by slug. Upload photos here only when you cannot push from Git.</p>
        <Link className="admin-button admin-button--outline" href="/admin/machines">Manage machines</Link>
        <div className="admin-actions">
          <Link className="admin-button admin-button--outline" href="/admin/articles">Manage articles</Link>
          <Link className="admin-button admin-button--outline" href="/admin/industries">Manage industries</Link>
          <Link className="admin-button admin-button--outline" href="/admin/projects">Manage projects</Link>
        </div>
      </section>
    </main>
  );
}
