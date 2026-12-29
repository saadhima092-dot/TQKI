import type { Metadata } from "next";
import { Cairo, IBM_Plex_Sans_Arabic } from "next/font/google";
import "./globals.css";
import { ClinicProvider } from "@/lib/clinic-store";

const ibmPlexArabic = IBM_Plex_Sans_Arabic({
  variable: "--font-ibm-plex-arabic",
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const cairo = Cairo({
  variable: "--font-cairo",
  subsets: ["arabic", "latin"],
  weight: ["600", "700", "800"],
  display: "swap",
});

const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://dr-amarfellah.vercel.app"
).replace(/\/+$/, "");

const SITE_NAME = "عيادة د. عمار فلاح";
const SITE_TITLE =
  "د. عمار فلاح | طبيب عظام ومفاصل والمنظار - سطيف | Dr Ammar Fellah";
const SITE_DESCRIPTION =
  "عيادة الدكتور عمار فلاح لطب وجراحة العظام والمفاصل والمنظار، حي لمرارسة بسطيف. احجز موعدك أونلاين أو اتصل على 039 42 65 75 | Dr. Fellah Amar.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  keywords: [
    "دكتور عمار",
    "د. عمار فلاح",
    "دكتور عمار فلاح",
    "طبيب عظام سطيف",
    "docteur ammar",
    "dr fellah amar",
    "orthopediste setif",
  ],
  alternates: {
    canonical: SITE_URL,
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "16x16 32x32 48x48", type: "image/x-icon" },
      { url: "/icon.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: ["/favicon.ico"],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
  openGraph: {
    type: "website",
    locale: "ar_DZ",
    url: SITE_URL,
    siteName: SITE_NAME,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [
      {
        url: `${SITE_URL}/og-image.png`,
        width: 1200,
        height: 630,
        alt: "عيادة د. عمار فلاح — طب وجراحة العظام والمفاصل والمنظار",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [`${SITE_URL}/og-image.png`],
  },
  robots: {
    index: true,
    follow: true,
  },
  verification: {
    google:
      process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ||
      "Nsf9OfHWl4gZyX7zWJJ8UKeKcMKo4V2STQfZnDBK7Io",
  },
};

const structuredDataJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      name: SITE_NAME,
      alternateName: ["Dr. Fellah Amar", "دكتور عمار فلاح", "طبيب عمار"],
      url: SITE_URL,
      inLanguage: "ar",
    },
    {
      "@type": "Physician",
      "@id": `${SITE_URL}/#physician`,
      name: "دكتور عمار فلاح - Dr. Fellah Amar",
      alternateName: ["طبيب عمار", "دكتور عمار", "Docteur Ammar"],
      description: SITE_DESCRIPTION,
      medicalSpecialty: "Orthopedic",
      telephone: "+213773740488",
      contactPoint: [
        {
          "@type": "ContactPoint",
          telephone: "+213773740488",
          contactType: "appointments",
          areaServed: "DZ",
        },
        {
          "@type": "ContactPoint",
          telephone: "+21339426575",
          contactType: "customer service",
          areaServed: "DZ",
        },
      ],
      url: SITE_URL,
      logo: `${SITE_URL}/images/logo.png`,
      image: `${SITE_URL}/og-image.png`,
      address: {
        "@type": "PostalAddress",
        streetAddress: "حي لمرارسة، الطريق الرئيسي، قرب فندق زيدان",
        addressLocality: "سطيف",
        addressRegion: "سطيف",
        addressCountry: "DZ",
      },
    },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ar"
      dir="rtl"
      className={`${ibmPlexArabic.variable} ${cairo.variable} h-full antialiased`}
    >
      <head>
        <link rel="icon" href="/favicon.ico" sizes="any" />
        <link rel="icon" href="/icon.png" type="image/png" sizes="192x192" />
        <link rel="shortcut icon" href="/favicon.ico" type="image/x-icon" />
        <link
          rel="apple-touch-icon"
          href="/apple-touch-icon.png"
          sizes="180x180"
        />
      </head>
      <body className="min-h-full flex flex-col bg-[#F8FAFC] text-[#0F172A]">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(structuredDataJsonLd),
          }}
        />
        <ClinicProvider>{children}</ClinicProvider>
      </body>
    </html>
  );
}
