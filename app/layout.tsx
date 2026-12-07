import type { Metadata, Viewport } from 'next';
import './globals.css';
import NetworkStatusBanner from '@/components/NetworkStatusBanner';

export const metadata: Metadata = {
  title: 'INNOVART - Gestión Financiera',
  description: 'Plataforma para administración financiera y verificación de pagos.',
  manifest: '/manifest.json',
  icons: {
    icon: '/Innovart-logo.jpg',
    apple: '/Innovart-logo.jpg',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'INNOVART',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#0c051a',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body
        className="min-h-screen bg-[#fafafa] text-zinc-900 antialiased selection:bg-purple-100 selection:text-purple-900"
        suppressHydrationWarning
      >
        <NetworkStatusBanner />
        {children}
      </body>
    </html>
  );
}
