import type { Metadata } from "next";
import { Suspense } from "react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import Tracker from "@/components/Tracker";
import { site } from "@/lib/site";
import "./globals.css";


export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: "논술의 시대 · 수리논술", template: "%s · 논술의 시대" },
  description: site.description,
  openGraph: { siteName: site.name, locale: "ko_KR", type: "website", images: ["/brand/logo_main.png"] },
  icons: { icon: "/brand/logo_main.png" },
  // "./"는 각 페이지 자기 주소로 풀린다(쿼리 제외). 페이지가 따로 지정하면 그쪽이 우선
  alternates: { canonical: "./" },
  // 검색 콘솔 소유 확인 코드: lib/site.ts의 verify에 넣으면 <meta>로 나간다
  verification: {
    ...(site.verify.google ? { google: site.verify.google } : {}),
    ...(site.verify.naver ? { other: { "naver-site-verification": site.verify.naver } } : {}),
  },
};

const orgLd = {
  "@context": "https://schema.org",
  "@type": "EducationalOrganization",
  name: site.name,
  url: site.url,
  logo: `${site.url}/brand/logo_main.png`,
  description: site.description,
  sameAs: [site.instagram, site.youtube],
};

// 검색 결과에 사이트 이름("논술의 시대")이 뜨도록 돕는 WebSite 표시(구글 사이트 이름 기준)
const siteLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: site.name,
  alternateName: ["논술의시대", "nonsulera"],
  url: `${site.url}/`,
  inLanguage: "ko",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <head>
        <link rel="preconnect" href="https://cdn.jsdelivr.net" crossOrigin="" />
        <link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css" />
      </head>
      <body>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(orgLd) }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(siteLd) }} />
        <Header />
        <main>{children}</main>
        <Footer />
        <Suspense fallback={null}><Tracker /></Suspense>
      </body>
    </html>
  );
}
