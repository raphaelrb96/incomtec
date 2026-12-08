import type { Metadata } from "next";
import { Suspense } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import { AuthProvider } from "@/contexts/AuthContext";
import { SiteConfigProvider } from "@/contexts/SiteConfigContext";
import { CommerceProvider } from "@/contexts/CommerceContext";
import { SplashScreen } from "@/components/SplashScreen";
import { AuthQuickModal } from "@/components/modals/AuthQuickModal";
import { QuickCartDrawer } from "@/components/modals/QuickCartDrawer";
import { QuickFavoritesDrawer } from "@/components/modals/QuickFavoritesDrawer";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://incomtec.com.br";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Incomtec | Soluções Empresariais e Industriais",
    template: "%s | Incomtec",
  },
  description:
    "Distribuidor B2B de automação industrial, sensores, CLPs, fontes, ferramentas, informática e componentes eletrônicos. Compra direta e cotação rápida por Part Number com entrega para todo o Brasil.",
  keywords: [
    "automação industrial",
    "componentes eletrônicos",
    "sensores industriais",
    "CLP",
    "distribuidor B2B",
    "cotação part number",
    "Incomtec",
    "soluções tecnológicas",
    "informática",
    "ferramentas"
  ],
  openGraph: {
    type: "website",
    locale: "pt_BR",
    url: siteUrl,
    siteName: "Incomtec",
    title: "Incomtec | Soluções Empresariais e Industriais",
    description:
      "Distribuidor com estoque local, nacional e sob encomenda. Solicite cotações ou compre online com faturamento para CNPJ.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-snippet": -1,
      "max-image-preview": "large",
      "max-video-preview": -1,
    },
  },
};

const organizationJsonLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "INCOMTEC",
  url: siteUrl,
  description:
    "Fornecedor B2B de automação industrial, sensores, controladores, componentes eletrônicos, e muito mais, com atendimento local e nacional.",
  areaServed: {
    "@type": "Country",
    name: "Brasil",
  },
  contactPoint: [
    {
      "@type": "ContactPoint",
      contactType: "sales",
      availableLanguage: ["Portuguese"],
      areaServed: "BR",
    },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }}
        />
        <Suspense fallback={<SplashScreen />}>
          <SiteConfigProvider>
            <AuthProvider appEnv="client">
              <CommerceProvider>
                {children}
                <AuthQuickModal />
                <QuickCartDrawer />
                <QuickFavoritesDrawer />
              </CommerceProvider>
            </AuthProvider>
          </SiteConfigProvider>
        </Suspense>
      </body>
    </html>
  );
}
