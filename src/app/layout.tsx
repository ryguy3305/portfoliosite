import type { Metadata } from "next";
import { Inter, Lora } from "next/font/google";
import "./globals.css";
import KoiPond from "@/components/KoiPond";

const inter = Inter({ subsets: ["latin"] });
const lora = Lora({ subsets: ["latin"], variable: "--font-serif" });

export const metadata: Metadata = {
  title: "Ryan Jackman | Portfolio",
  description: "Ryan Jackman — computer science & engineering at Ohio State. Software, community, and a little music.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body className={`${inter.className} ${lora.variable}`}><KoiPond />{children}</body></html>;
}
