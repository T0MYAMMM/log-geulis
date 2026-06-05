import type { Metadata } from "next";
import { Hanken_Grotesk, Fraunces } from "next/font/google";
import "./globals.css";

// Editorial pairing borrowed from the reference dashboard: a characterful
// serif for display headings + a clean grotesk for body/UI text.
const sans = Hanken_Grotesk({
  subsets: ["latin"],
  variable: "--font-hanken",
  display: "swap",
});
const display = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const APP_TITLE = process.env.APP_TITLE ?? "log-geulis";

export const metadata: Metadata = {
  title: APP_TITLE,
  description: "Structured log monitoring with the project-standard format.",
};

/**
 * Root layout.
 *
 * The inline script in <head> applies the saved theme + zoom preference
 * before first paint to avoid a dark-mode flash and a font-size jump.
 */
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${sans.variable} ${display.variable}`}
    >
      <head>
        <script
          // eslint-disable-next-line react/no-danger
          dangerouslySetInnerHTML={{
            __html: `(function(){try{
              var prefersDark=window.matchMedia("(prefers-color-scheme: dark)").matches;
              var s={};
              try{var raw=localStorage.getItem("log-geulis");if(raw){s=(JSON.parse(raw).state)||{};}}catch(e){}
              document.documentElement.dataset.theme=s.theme||(prefersDark?"dark":"light");
              if(typeof s.logFontSize==="number"){document.documentElement.style.setProperty("--log-font-size",s.logFontSize+"px");}
              if(typeof s.uiZoom==="number"){document.documentElement.style.zoom=String(s.uiZoom);}
            }catch(e){}})();`,
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
