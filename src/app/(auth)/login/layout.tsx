import type { Metadata } from 'next';
import { Source_Sans_3 } from 'next/font/google';

export const metadata: Metadata = {
  title: 'Log In',
};

// Same typeface as the Amplio Social website, loaded only on the login page
const sourceSans = Source_Sans_3({ subsets: ['latin'], display: 'swap', variable: '--font-amplio' });

export default function LoginLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div className={sourceSans.variable}>{children}</div>;
}
