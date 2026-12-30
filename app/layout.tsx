import type { Metadata, Viewport } from "next";
import "./globals.css";
import { NotificationProvider } from "@/components/ui/NotificationProvider";

export const viewport: Viewport = {
  themeColor: "#102b50",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
};

export const metadata: Metadata = {
  title: "School QA Bkms1 - โรงเรียนเทศบาล ๑ บ้านกลาง",
  description: "ระบบบริหารจัดการข้อมูลประกันคุณภาพสถานศึกษา โรงเรียนเทศบาล ๑ บ้านกลาง สังกัดเทศบาลตำบลบ้านกลาง จ.ลำพูน",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "QA Bkms1",
  },
  icons: {
    icon: "/logo.png",
    shortcut: "/logo.png",
    apple: "/logo.png",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="th">
      <body>
        <NotificationProvider>{children}</NotificationProvider>
      </body>
    </html>
  );
}
