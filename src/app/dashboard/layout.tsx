import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "بوابة الإدارة | عيادة د. عمار فلاح",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
    },
  },
};

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
