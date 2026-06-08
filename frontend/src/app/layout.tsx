import type { Metadata } from 'next';
import './globals.css';
import Header from '../components/Header';

export const metadata: Metadata = {
  title: 'MyRestaurant System',
  description: 'POS, Kitchen Display, and Reservations',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      {/* 1. Removed pt-16 and min-h-screen from body
        2. Added overflow-x-hidden to prevent horizontal scrolling from causing vertical scrollbars 
      */}
      <body 
        className="bg-gray-100 text-gray-900 overflow-x-hidden"
        suppressHydrationWarning
      >
        <Header />
        
        {/* Moved the structure logic here. 
          min-h-[100dvh] ensures it perfectly fits the screen (even on mobile browsers).
        */}
        <main className="pt-16 min-h-[100dvh] flex flex-col">
          {children}
        </main>
        
      </body>
    </html>
  );
}