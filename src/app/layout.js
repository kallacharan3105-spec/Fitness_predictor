import "./globals.css";

export const metadata = {
  title: "Split & Scale - Fullstack Fitness Planner",
  description: "Personalized diet plans, customized strength routines, and interactive weight tracking logs powered by MongoDB and physiological modeling.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
