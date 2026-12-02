import type { Metadata } from 'next';
import './admin.css';
import './studio.css';
export const metadata: Metadata = {
  title: 'Mirbahçe Yönetim',
  robots: { index: false, follow: false },
};
export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
