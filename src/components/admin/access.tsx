'use client';
import { useState } from 'react';
import { LogIn, LogOut } from 'lucide-react';
import { api, useAction } from './action';
import { Feedback, Label } from './fields';
import { Button } from './ui';
export function LoginForm() {
  const [show, setShow] = useState(false);
  const action = useAction();
  return (
    <form
      className="admin-stack"
      onSubmit={(event) => {
        event.preventDefault();
        const values = Object.fromEntries(new FormData(event.currentTarget));
        void action.run(
          async () => {
            await api('login', values);
            action.router.replace('/admin');
            action.router.refresh();
          },
          'Giriş başarılı.',
          false,
        );
      }}
    >
      <Label name="E-posta">
        <input
          name="email"
          type="email"
          autoComplete="username"
          maxLength={254}
          required
        />
      </Label>
      <Label name="Parola">
        <input
          name="password"
          type={show ? 'text' : 'password'}
          autoComplete="current-password"
          maxLength={128}
          required
        />
      </Label>
      <label className="admin-check">
        <input
          type="checkbox"
          checked={show}
          onChange={(event) => setShow(event.target.checked)}
        />
        Parolayı göster
      </label>
      <Feedback message={action.message} error={action.error} />
      <Button type="submit" disabled={action.busy}>
        <LogIn size={17} />
        {action.busy ? 'Giriş yapılıyor…' : 'Giriş yap'}
      </Button>
    </form>
  );
}
export function LogoutButton() {
  const action = useAction();
  return (
    <div>
      <Button
        variant="ghost"
        disabled={action.busy}
        onClick={() =>
          void action.run(
            async () => {
              await api('logout');
              action.router.replace('/admin/giris');
              action.router.refresh();
            },
            '',
            false,
          )
        }
      >
        <LogOut size={17} />
        Çıkış yap
      </Button>
      <Feedback message="" error={action.error} />
    </div>
  );
}
