import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'G Tie 3D – City Business & Empire War Tycoon | Gamerkie Present',
  description:
    'Start from a street tea cart, build G Tie City with Timber, Lodge, Hospital & Mega Mall, defend against thieves, upgrade your army, and win $5 Billion.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: '#bae6fd',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="m-0 h-screen w-screen overflow-hidden bg-sky-200 font-sans antialiased">
        {children}
      </body>
    </html>
  );
}
