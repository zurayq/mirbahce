import Link from 'next/link';
import { redirect } from 'next/navigation';
import { LoginForm } from '@/components/admin/access';
import { Card } from '@/components/admin/ui';
import { session } from '@/lib/security';
export default async function Login() {
  if (await session()) redirect('/admin');
  return (
    <main className="admin-login">
      <div>
        <Link href="/tr" className="admin-wordmark">
          Mirbahçe<span>YÖNETİM</span>
        </Link>
        <Card>
          <h1>Yönetici girişi</h1>
          <LoginForm />
        </Card>
      </div>
    </main>
  );
}
