import "./globals.css";
import { ThemeProvider } from "@/context/ThemeContext";
import { ToastProvider } from "@/components/providers/ToastProvider";
import { DialogProvider } from "@/components/providers/DialogProvider";
import AuthProvider from "@/components/providers/AuthProvider";

export const metadata = {
  metadataBase: new URL("https://helix.seraphimstudio.in"),
  title: {
    default: "Helix | Collaboration Reimagined",
    template: "%s | Helix"
  },
  description: "Helix is a modern, high-performance collaboration platform designed to streamline task tracking, projects, and discussions for engineering and design teams. A product of Seraphim Studio.",
  keywords: ["collaboration", "project management", "tasks", "Helix", "kanban", "chat", "calendar", "Seraphim Studio"],
  authors: [{ name: "Seraphim Studio", url: "https://helix.seraphimstudio.in" }],
  creator: "Seraphim Studio",
  publisher: "Seraphim Studio",
  robots: "index, follow",
  openGraph: {
    title: "Helix | Collaboration Reimagined",
    description: "Helix is a modern, high-performance collaboration platform designed to streamline task tracking, projects, and discussions. A product of Seraphim Studio.",
    url: "https://helix.seraphimstudio.in",
    siteName: "Helix by Seraphim Studio",
    images: [
      {
        url: "/helix_logo.svg",
        width: 800,
        height: 600,
        alt: "Helix Branding Logo",
      },
    ],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Helix | Collaboration Reimagined",
    description: "Helix is a modern, high-performance collaboration platform designed to streamline task tracking, projects, and discussions.",
    images: ["/helix_logo.svg"],
  },
  verification: {
    google: "jwHtc4UM9Fkau-ZuBo36ukn5IuC6A1AJu56ZTxG_jrY",
  }
};

const themeInitScript = `
(function(){
  try {
    var t = localStorage.getItem("theme");
    var dark = t ? t === "dark" : window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    if (dark) document.documentElement.classList.add("dark");
    var fs = localStorage.getItem("font-size") || "medium";
    document.documentElement.classList.add("font-size-" + fs);
    var preset = localStorage.getItem("accent-preset") || "purple";
    var custom = localStorage.getItem("custom-accent") || "";
    var presets = {
      purple: ["#7c3aed", "#8b5cf6"],
      blue: ["#2563eb", "#60a5fa"],
      green: ["#16a34a", "#4ade80"],
      orange: ["#ea580c", "#f97316"],
      red: ["#dc2626", "#f87171"],
      pink: ["#db2777", "#f472b6"]
    };
    if (preset === "custom" && custom) {
      document.documentElement.style.setProperty("--accent", custom);
    } else {
      var pair = presets[preset] || presets.purple;
      document.documentElement.style.setProperty("--accent", dark ? pair[1] : pair[0]);
    }
  } catch (e) {}
})();
`;

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        <AuthProvider>
          <ThemeProvider>
            <ToastProvider>
              <DialogProvider>
                {children}
              </DialogProvider>
            </ToastProvider>
          </ThemeProvider>
        </AuthProvider>
      </body>
    </html>
  );
}