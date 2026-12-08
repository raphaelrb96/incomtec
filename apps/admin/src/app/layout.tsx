import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Geist, Geist_Mono } from 'next/font/google';
import { ThemeProvider } from '@/contexts/ThemeContext';
import { AuthProvider } from '@/contexts/AuthContext';
import { AdminPersistentLayout } from '@/components/AdminShell';
import './globals.css';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'Incomtec Painel Administrativo',
  description:
    'Painel administrativo restrito para gestão de produtos, cotações, pedidos, estoque e clientes empresariais.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-BR"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased light`}
      suppressHydrationWarning
    >
      <body className="min-h-full bg-white text-zinc-900 font-sans selection:bg-red-600/20 selection:text-red-900 transition-colors duration-300">
        <ThemeProvider>
          <Suspense fallback={null}>
            <AuthProvider appEnv="admin">
              <AdminPersistentLayout>{children}</AdminPersistentLayout>
            </AuthProvider>
          </Suspense>
        </ThemeProvider>
      </body>
    </html>
  );
}
