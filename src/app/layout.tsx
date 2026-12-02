import type { Metadata } from "next";
import { Noto_Sans, Noto_Sans_Myanmar } from "next/font/google";
import { Providers } from "./providers";
import "./globals.css";

const noto = Noto_Sans({ variable: "--font-noto", subsets: ["latin"] });
const notoMyanmar = Noto_Sans_Myanmar({
  variable: "--font-myanmar",
  subsets: ["myanmar"],
  weight: ["400", "500", "700"],
});

export const metadata: Metadata = {
  title: "RetailPOS",
  description: "Point of sale and back office for retail shops",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${noto.variable} ${notoMyanmar.variable}`}>
      <body className="bg-muted antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
