import {expect, test} from '@playwright/test';

const pages = ['/', '/machines', '/parts', '/industries', '/knowledge', '/projects', '/privacy', '/about', '/contact'];
type CapturedAnalyticsBeacon = {url: string; payload: {name?: string; path?: string; label?: string}};

test('placeholder pages return 200 in English and Urdu', async ({request}) => {
  for (const path of pages) {
    const englishResponse = await request.get(path);
    expect(englishResponse.status(), `English route ${path}`).toBe(200);

    const urduPath = path === '/' ? '/ur' : `/ur${path}`;
    const urduResponse = await request.get(urduPath);
    expect(urduResponse.status(), `Urdu route ${urduPath}`).toBe(200);
  }
});

test('home pages expose the expected language and direction', async ({page}) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');

  await page.goto('/ur');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ur');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
});

test('robots and sitemap routes return 200', async ({request}) => {
  expect((await request.get('/robots.txt')).status()).toBe(200);
  expect((await request.get('/sitemap.xml')).status()).toBe(200);
});

test('draft documents are reachable without indexing and excluded from discovery', async ({page, request}) => {
  test.setTimeout(120000);
  const paths = ['/knowledge/what-is-a-mother-baby-granulator', '/industries/plastic-recycling', '/projects/example-project'];
  const sitemap = await (await request.get('/sitemap.xml')).text();
  const llms = await (await request.get('/llms.txt')).text();
  for (const path of paths) {
    expect(sitemap).not.toContain(path);
    expect(llms).not.toContain(path);
    for (const prefix of ['', '/ur']) {
      expect((await page.goto(prefix + path))?.status()).toBe(200);
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    }
  }
  for (const type of ['knowledge', 'industries', 'projects']) {
    expect((await request.get('/' + type + '/unknown-slug')).status()).toBe(404);
    expect((await request.get('/ur/' + type + '/unknown-slug')).status()).toBe(404);
  }
});

test('RSS is valid XML without draft articles', async ({page, request}) => {
  const response = await request.get('/rss.xml');
  expect(response.status()).toBe(200);
  const xml = await response.text();
  const parsed = await page.evaluate((text) => {
    const doc = new DOMParser().parseFromString(text, 'application/xml');
    return {errors: doc.querySelectorAll('parsererror').length, version: doc.querySelector('rss')?.getAttribute('version')};
  }, xml);
  expect(parsed).toEqual({errors: 0, version: '2.0'});
  expect(xml).not.toContain('what-is-a-mother-baby-granulator');
});

test('parts request prepares WhatsApp and email without submitting', async ({page}) => {
  await page.goto('/parts');
  await page.getByLabel('Machine or part name').fill('Test machine');
  await page.getByLabel('Quantity').fill('2');
  const whatsapp = await page.getByRole('link', {name: 'Send on WhatsApp'}).getAttribute('href');
  const email = await page.getByRole('link', {name: 'Send by email'}).getAttribute('href');
  expect(new URL(whatsapp!).searchParams.get('text')).toContain('Test machine');
  expect(decodeURIComponent(email!)).toContain('Test machine');
});

test('admin login is available but excluded from indexing', async ({request, page}) => {
  const response = await request.get('/admin/login');
  expect(response.status()).toBe(200);
  expect(response.headers()['x-robots-tag']).toContain('noindex');
  await page.goto('/admin/login');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  await expect(page.getByText('Supabase is not configured')).toBeVisible();
});

test('admin dashboard redirects to login when not signed in', async ({request}) => {
  const response = await request.get('/admin');
  expect(response.status()).toBe(200);
  expect(new URL(response.url()).pathname).toBe('/admin/login');
});

test('machine administration requires sign in', async ({request}) => {
  for (const path of ['/admin/machines', '/admin/machines/new', '/admin/machines/mother-baby-granulator/edit', '/admin/machines/mother-baby-granulator/preview']) {
    const response = await request.get(path);
    expect(response.status()).toBe(200);
    expect(new URL(response.url()).pathname).toBe('/admin/login');
  }
});

test('document administration requires sign in', async ({request}) => {
  for (const collection of ['articles', 'industries', 'projects']) {
    for (const suffix of ['', '/new', '/test-item/preview', '/test-item/edit']) {
      const response = await request.get('/admin/' + collection + suffix);
      expect(response.status()).toBe(200);
      expect(new URL(response.url()).pathname).toBe('/admin/login');
    }
  }
});

test('machine lists exclude drafts in both languages', async ({page}) => {
  for (const path of ['/machines', '/ur/machines']) {
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.locator('.machine-list__link[href*="mother-baby-granulator"]')).toHaveCount(0);
  }
});

test('admin is excluded from sitemap and disallowed in robots', async ({request}) => {
  const sitemap = await request.get('/sitemap.xml');
  expect(await sitemap.text()).not.toContain('/admin');
  const robots = await request.get('/robots.txt');
  expect(await robots.text()).toContain('Disallow: /admin');
});

test('event tracking accepts valid payload without Supabase configuration', async ({request}) => {
  const response = await request.post('/api/track', {
    data: {name: 'page_view', path: '/', lang: 'en', referrer_host: null}
  });
  expect(response.status()).toBe(204);
});

test('event tracking returns no content for invalid payload', async ({request}) => {
  const response = await request.post('/api/track', {
    data: {name: 'not_allowed', path: '/?private=1', lang: 'xx'}
  });
  expect(response.status()).toBe(204);
});

test('page and machine views are sent without query strings', async ({page}) => {
  await page.addInitScript(() => {
    const browserWindow = window as Window & {__analyticsBeacons?: CapturedAnalyticsBeacon[]};
    browserWindow.__analyticsBeacons = [];
    Object.defineProperty(navigator, 'sendBeacon', {
      configurable: true,
      value: (url: string, body: BodyInit | null) => {
        if (body instanceof Blob) {
          void body.text().then((text) => {
            browserWindow.__analyticsBeacons?.push({url, payload: JSON.parse(text)});
          });
        }
        return true;
      }
    });
  });

  await page.goto('/');
  await expect.poll(() => page.evaluate(() => (window as Window & {__analyticsBeacons?: CapturedAnalyticsBeacon[]}).__analyticsBeacons?.some(({url, payload}) => url === '/api/track' && payload.name === 'page_view' && payload.path === '/') ?? false), {timeout: 30_000}).toBe(true);
  await page.goto('/machines/mother-baby-granulator');
  await expect.poll(() => page.evaluate(() => (window as Window & {__analyticsBeacons?: CapturedAnalyticsBeacon[]}).__analyticsBeacons?.some(({url, payload}) => url === '/api/track' && payload.name === 'machine_view' && payload.label === 'mother-baby-granulator') ?? false), {timeout: 30_000}).toBe(true);
  const events = await page.evaluate(() => (window as Window & {__analyticsBeacons?: CapturedAnalyticsBeacon[]}).__analyticsBeacons ?? []);
  expect(events.every(({payload}) => !payload.path?.includes('?'))).toBe(true);
});

test('home page omits Google Analytics when no measurement ID is configured', async ({page}) => {
  await page.goto('/');
  expect(await page.content()).not.toContain('googletagmanager.com');
});

test('English home page includes a language switch link', async ({page}) => {
  await page.goto('/');
  const languageSwitches = page.locator('a[href="/ur"]');
  await expect(languageSwitches).toHaveCount(2);
  await expect(languageSwitches.first()).toHaveAttribute('data-track', 'language_switch');
  await expect(languageSwitches.first()).toBeVisible();
  await expect(languageSwitches.last()).toBeHidden();
});

test('design shell exposes header, footer, WhatsApp, and machine tabs in both locales', async ({page}) => {
  for (const path of ['/', '/ur']) {
    await page.goto(path);
    await expect(page.locator('header.site-header')).toBeVisible();
    await expect(page.locator('footer.site-footer')).toBeVisible();
    await expect(page.locator('a[href="https://wa.me/923444850161"][data-track="whatsapp_click"]')).toBeVisible();
    await expect(page.getByRole('tab')).toHaveCount(6);
  }
});

test('machine selection updates the heading and quote destination', async ({page}) => {
  await page.goto('/');
  await page.getByRole('tab', {name: 'Circular Loom'}).click();
  await expect(page.getByRole('heading', {name: 'Circular Loom'})).toBeVisible();
  await expect(page.getByRole('link', {name: 'Get a Quote'}).last()).toHaveAttribute('href', '/contact?machine=circular-loom');
});

test('localized canonical and hreflang links are present', async ({page}) => {
  await page.goto('/');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'http://localhost:3000');
  await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute('href', 'http://localhost:3000');
  await expect(page.locator('link[rel="alternate"][hreflang="ur"]')).toHaveAttribute('href', 'http://localhost:3000/ur');
  await expect(page.locator('link[rel="alternate"][hreflang="x-default"]')).toHaveAttribute('href', 'http://localhost:3000');

  await page.goto('/ur');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'http://localhost:3000/ur');
  await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute('href', 'http://localhost:3000');
  await expect(page.locator('link[rel="alternate"][hreflang="ur"]')).toHaveAttribute('href', 'http://localhost:3000/ur');
});

test('homepage includes Organization JSON-LD', async ({page}) => {
  await page.goto('/');
  const scripts = page.locator('script[type="application/ld+json"]');
  const jsonLd = await scripts.allTextContents();
  const organization = jsonLd.flatMap((content) => JSON.parse(content)).find((item) => item['@type'] === 'Organization');
  expect(organization).toMatchObject({
    name: 'National Engineering Co.',
    telephone: '+923444850161',
    email: 'nationalengineeringco0@gmail.com',
    address: {addressLocality: 'Karachi', addressCountry: 'PK'}
  });
  expect(organization).not.toHaveProperty('sameAs');
});

test('llms.txt returns plain text', async ({request}) => {
  const response = await request.get('/llms.txt');
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toContain('text/plain');
  expect(await response.text()).toContain('National Engineering Co.');
});

test('draft machine detail is localized and noindex', async ({page, request}) => {
  for (const path of ['/machines/mother-baby-granulator', '/ur/machines/mother-baby-granulator']) {
    const response = await request.get(path);
    expect(response.status()).toBe(200);
    await page.goto(path);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    await expect(page.locator('.machine-media')).toHaveCount(0);
  }
});

test('unknown machine slug returns 404', async ({request}) => {
  expect((await request.get('/machines/not-a-machine')).status()).toBe(404);
  expect((await request.get('/ur/machines/not-a-machine')).status()).toBe(404);
});

test('sitemap excludes draft machine pages', async ({request}) => {
  const response = await request.get('/sitemap.xml');
  expect(response.status()).toBe(200);
  expect(await response.text()).not.toContain('mother-baby-granulator');
});
