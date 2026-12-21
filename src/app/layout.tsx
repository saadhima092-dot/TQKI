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

export const metadata: Metadata = {
  title: "عيادة د. عمار فلاح (Dr. Fellah Amar) | طب وجراحة العظام والجراحة بالمنظار — سطيف",
  description:
    "عيادة د. عمار فلاح لطب وجراحة العظام والجراحة بالمنظار، حي لمرارسة، قرب فندق زيدان — سطيف. الهاتف: 0773 74 04 88.",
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
        <ClinicProvider>{children}</ClinicProvider>
      </body>
    </html>
  );
}
