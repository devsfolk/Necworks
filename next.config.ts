import type {NextConfig} from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');
const nextConfig: NextConfig = {
  images: {unoptimized: true},
  async headers() {
    const noIndexHeaders = [{key: 'X-Robots-Tag', value: 'noindex, nofollow'}];
    return [
      {source: '/admin', headers: noIndexHeaders},
      {source: '/admin/:path*', headers: noIndexHeaders}
    ];
  }
};

export default withNextIntl(nextConfig);
