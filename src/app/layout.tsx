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

const MAINTENANCE = false;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko" className={`${notoSansKR.variable} dark h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        {MAINTENANCE && (
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 backdrop-blur-sm">
            <div className="bg-zinc-900 border border-zinc-700 rounded-2xl px-10 py-8 text-center max-w-sm mx-4 shadow-2xl">
              <div className="text-4xl mb-4">🔧</div>
              <h1 className="text-lg font-semibold text-white mb-2">점검 중입니다</h1>
              <p className="text-sm text-zinc-400">현재 서비스 개선 작업 중입니다.<br />잠시 후 다시 이용해 주세요.</p>
            </div>
          </div>
        )}
        {children}
      </body>
    </html>
  );
}
