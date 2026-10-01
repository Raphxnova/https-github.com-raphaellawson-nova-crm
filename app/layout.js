import './globals.css';

export const metadata = {
  title: 'Nova-CRM | Manage leads. Close deals. Grow faster.',
  description: 'Turn more leads into customers with a powerful, simple CRM built for modern teams.'
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
