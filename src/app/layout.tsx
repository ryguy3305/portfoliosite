import type { Metadata } from "next";
import { Inter, Lora } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });
const lora = Lora({ subsets: ["latin"], variable: "--font-serif" });

export const metadata: Metadata = {
  title: "Ryan Jackman | Portfolio",
  description: "Ryan Jackman — computer science & engineering at Ohio State. Software, community, and a little music.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body className={`${inter.className} ${lora.variable}`}>{children}</body></html>;
}
