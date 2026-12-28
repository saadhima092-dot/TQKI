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
  process.env.NEXT_PUBLIC_SITE_URL || "https://docteur-ammar.vercel.app"
).replace(/\/+$/, "");

const SITE_TITLE = "دكتور عمار فلاح | طبيب عمار — طب وجراحة العظام والمنظار (سطيف)";
const SITE_DESCRIPTION =
  "الموقع الرسمي لعيادة الدكتور عمار فلاح (طبيب عمار / Docteur Ammar Fellah) في سطيف — طب وجراحة العظام والمفاصل والجراحة بالمنظار، طلب موعد ومتابعة الدور المباشر.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  keywords: [
    "دكتور عمار",
    "طبيب عمار",
    "دكتور عمار فلاح",
    "طبيب عظام سطيف",
    "docteur ammar",
    "dr fellah amar",
    "orthopediste setif",
  ],
  alternates: {
    canonical: SITE_URL,
  },
  openGraph: {
    type: "website",
    locale: "ar_DZ",
    url: SITE_URL,
    siteName: "عيادة د. عمار فلاح — طب وجراحة العظام",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [
      {
        url: "/images/logo.png",
        width: 420,
        height: 195,
        alt: "دكتور عمار فلاح - Dr. Fellah Amar",
      },
    ],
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

const physicianJsonLd = {
  "@context": "https://schema.org",
  "@type": "Physician",
  name: "دكتور عمار فلاح - Dr. Fellah Amar",
  alternateName: ["طبيب عمار", "دكتور عمار", "Docteur Ammar"],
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
  image: `${SITE_URL}/images/logo.png`,
  address: {
    "@type": "PostalAddress",
    streetAddress: "حي لمرارسة، الطريق الرئيسي، قرب فندق زيدان",
    addressLocality: "سطيف",
    addressRegion: "سطيف",
    addressCountry: "DZ",
  },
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
      <body className="min-h-full flex flex-col bg-[#F8FAFC] text-[#0F172A]">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(physicianJsonLd) }}
        />
        <ClinicProvider>{children}</ClinicProvider>
      </body>
    </html>
  );
}
