import type { Metadata, Viewport } from 'next';
import { Inter, Source_Sans_3 } from 'next/font/google';
import { Providers } from '@/components/providers';

// Self-hosted web font so Windows, Mac and phones all render the same type
// (the previous 'SF Pro Display' only exists on Apple devices).
const inter = Inter({ subsets: ['latin'], display: 'swap', variable: '--font-inter' });
// Amplio Social typeface, used by the Amplio light theme
const sourceSans = Source_Sans_3({ subsets: ['latin'], display: 'swap', variable: '--font-amplio' });
import { APP_CONFIG } from '@/lib/constants';
import './globals.css';
import './theme-amplio.css';

export const metadata: Metadata = {
  title: {
    default: APP_CONFIG.fullTitle,
    template: `%s | ${APP_CONFIG.fullTitle}`,
  },
  description: APP_CONFIG.description,
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '32x32' },
      { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
      { url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
    ],
    apple: [
      { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#000000' },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className={`${inter.variable} ${sourceSans.variable} overflow-x-hidden`}>
      <body className="antialiased min-h-screen overflow-x-hidden bg-[var(--background)] text-[var(--foreground)]">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
