import type { Metadata } from 'next';
import { Noto_Sans_KR } from 'next/font/google';
import './globals.css';

const notoSansKR = Noto_Sans_KR({
  variable: '--font-sans',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
});

export const metadata: Metadata = {
  title: '메이플플래닛 썬/콜 합마 계산기',
  description: '메이플플래닛 썬/콜 법사의 합마(INT+마력)를 계산하고, 아이템 착용 가능 여부와 필요 LUK을 알아보세요.',
  keywords: ['메이플플래닛', '썬콜', '합마', '계산기', '법사', '스텟'],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko" className={`${notoSansKR.variable} dark h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
