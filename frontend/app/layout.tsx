import type { Metadata } from "next";
import { Suspense } from "react";
import "./globals.css";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { WhatsAppSupport } from "@/components/whatsapp-support";
import { GoogleAuthProvider } from "@/components/google-auth-provider";
import { EntrancePopup } from "@/components/entrance-popup";
import { MaintenanceGuard } from "@/components/maintenance-guard";
import { FestivalThemeBanner } from "@/components/festival-theme-banner";
import { FestivalEffects } from "@/components/festival-effects";
import { getSiteSettings } from "@/lib/api";

const businessName = process.env.NEXT_PUBLIC_BUSINESS_NAME || "MSTS-GJS Production Store";
const legalOwnerName = process.env.NEXT_PUBLIC_LEGAL_OWNER_NAME || "GNANAJEBASEELAN G";
const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "gjs2721@gmail.com";
const supportPhone = process.env.NEXT_PUBLIC_SUPPORT_PHONE || "+91-7845727002";
const businessAddress = process.env.NEXT_PUBLIC_BUSINESS_ADDRESS || "No 18 Kamala Nehru Colony, Arumuganeri, Tamilnadu, India - 628202";
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://mstsgjsproductionstore.com";

export const metadata: Metadata = {
  title: "MSTS-GJS Production Store",
  description:
    "MSTS-GJS Production Store, owned and operated by GNANAJEBASEELAN G, sells MSTS and Open Rails digital downloads priced in Indian Rupees (INR).",
  keywords: [
    "MSTS-GJS Production Store",
    "GNANAJEBASEELAN G",
    "GJS Production",
    "MSTS assets",
    "Open Rails assets",
    "INR digital downloads",
    "Cashfree Payments"
  ],
  openGraph: {
    title: "MSTS-GJS Production Store",
    description:
      "Digital MSTS and Open Rails downloads by GJS Production. Paid products are priced in Indian Rupees (INR).",
    url: siteUrl,
    siteName: "MSTS-GJS Production Store",
    type: "website"
  },
  icons: {
    icon: "/gjs-pro-logo.png",
    shortcut: "/gjs-pro-logo.png",
    apple: "/gjs-pro-logo.png"
  }
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const siteSettings = await getSiteSettings();
  const organizationJsonLd = {
    "@context": "https://schema.org",
    "@type": "OnlineStore",
    name: businessName,
    legalName: legalOwnerName,
    url: siteUrl,
    email: supportEmail,
    telephone: supportPhone,
    address: businessAddress,
    currenciesAccepted: "INR",
    paymentAccepted: "Cashfree Payments, UPI, card, net banking",
    priceRange: "₹0.00 - ₹999.00",
    description:
      "MSTS-GJS Production Store sells downloadable digital assets for MSTS and Open Rails. Paid products are priced in Indian Rupees (INR ₹)."
  };

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@600;700&family=DotGothic16&family=Hind:wght@400;600;700&family=Mukta:wght@400;600;700;800&family=Noto+Sans+Tamil:wght@400;700;800&family=Roboto+Condensed:wght@400;700;900&family=Share+Tech+Mono&family=Tiro+Devanagari+Hindi&family=VT323&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html: "try{var t=localStorage.getItem('siteTheme')||'dark';document.documentElement.dataset.theme=t;}catch(e){document.documentElement.dataset.theme='dark';}"
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(organizationJsonLd).replace(/</g, "\\u003c")
          }}
        />
        <GoogleAuthProvider>
          <Suspense fallback={null}>
            <MaintenanceGuard initialSettings={siteSettings}>
              <FestivalThemeBanner settings={siteSettings} />
              <SiteHeader />
              <main>{children}</main>
              <FestivalEffects settings={siteSettings} />
              <EntrancePopup />
              <WhatsAppSupport />
              <SiteFooter />
            </MaintenanceGuard>
          </Suspense>
        </GoogleAuthProvider>
      </body>
    </html>
  );
}
