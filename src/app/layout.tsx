import type { Metadata } from 'next';
import { Kode_Mono } from 'next/font/google';
import './globals.css';

const mono = Kode_Mono({ subsets: ['latin'], variable: '--font-mono' });
export const metadata: Metadata = { title: 'Fitness dashboard' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={mono.variable}><body>{children}</body></html>;
}
