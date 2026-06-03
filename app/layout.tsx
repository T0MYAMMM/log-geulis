import type { Metadata } from "next";
import "./globals.css";

const APP_TITLE = process.env.APP_TITLE ?? "Log Visualizer";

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
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          // eslint-disable-next-line react/no-danger
          dangerouslySetInnerHTML={{
            __html: `(function(){try{
              var t=localStorage.getItem("theme");
              var prefersDark=window.matchMedia("(prefers-color-scheme: dark)").matches;
              document.documentElement.dataset.theme=t||(prefersDark?"dark":"light");
              var z=parseInt(localStorage.getItem("logFontSize")||"12",10);
              if(!isNaN(z)){document.documentElement.style.setProperty("--log-font-size",z+"px");}
            }catch(e){}})();`,
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
