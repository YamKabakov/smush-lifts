import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { DatabaseGate } from "@/components/database-gate";
import { DialogsProvider } from "@/components/dialogs";
import { ResumeBar } from "@/components/resume-bar";
import { ServiceWorker } from "@/components/service-worker";
import { TabBar } from "@/components/tab-bar";
import "./globals.css";

/** Nunito: rounded, friendly, and its numerals stay clear at a glance on a
 *  weight or a rep count. Served from the app itself so it works offline. */
const nunito = localFont({
  src: "../node_modules/@fontsource-variable/nunito/files/nunito-latin-wght-normal.woff2",
  variable: "--font-nunito",
  weight: "200 1000",
  display: "swap",
});

/** Light only. `viewportFit: "cover"` lets the tab bar see the real
 *  safe-area insets on a Face ID iPhone. */
export const viewport: Viewport = {
  colorScheme: "light",
  viewportFit: "cover",
  themeColor: "#ffffff",
};

export const metadata: Metadata = {
  title: "Smush Lifts",
  description: "Smush's gym log",
  /** iOS still reads these meta tags, not the manifest, for an installed
   *  web app's title and status bar. */
  appleWebApp: { capable: true, title: "Smush Lifts", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${nunito.variable} h-full antialiased`}>
      <body className="pt-safe flex min-h-full flex-col font-sans">
        {/* Bottom padding = tab bar + resume bar + home indicator, so the
            last row of a list never hides underneath them. */}
        <DialogsProvider>
          <main className="mx-auto w-full max-w-lg flex-1 px-5 pt-5 pb-[calc(9rem+env(safe-area-inset-bottom))]">
            <DatabaseGate>
              {children}
              <ResumeBar />
            </DatabaseGate>
          </main>
          <TabBar />
        </DialogsProvider>
        <ServiceWorker />
      </body>
    </html>
  );
}
