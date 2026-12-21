import type {Metadata} from 'next';
import '../globals.css';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'NEC Admin',
  robots: {index: false, follow: false}
};

export default function AdminRootLayout({children}: Readonly<{children: React.ReactNode}>) {
  return (
    <html lang="en" dir="ltr">
      <body className="admin-body">{children}</body>
    </html>
  );
}
