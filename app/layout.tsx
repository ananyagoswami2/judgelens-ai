import type { Metadata } from 'next';
import './globals.css';
import './playground/playground.css';
import { ToastProvider } from '@/components/shared/ToastProvider';
import { AppShell } from '@/components/shared/AppShell';

export const metadata: Metadata = {
  title: 'JudgeLens AI — Better Problems. Fairer Contests.',
  description:
    'Integrated competitive programming problem design, difficulty calibration, deterministic validation, and editorial QA auditor.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">
        <ToastProvider>
          <AppShell>{children}</AppShell>
        </ToastProvider>
      </body>
    </html>
  );
}
