'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
export async function request<T>(
  path: string,
  payload: unknown,
  method = 'POST',
): Promise<T> {
  const response = await fetch(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const value = await response.json();
  if (!response.ok) throw new Error(value.error || 'İşlem tamamlanamadı.');
  return value as T;
}
export const api = <T>(action: string, payload: unknown = {}) =>
  request<T>('/api/admin/' + action, payload);
export function useAction() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  async function run(
    fn: () => Promise<unknown>,
    success = 'Değişiklikler kaydedildi.',
    refresh = true,
  ) {
    setBusy(true);
    setMessage('');
    setError('');
    try {
      await fn();
      setMessage(success);
      if (refresh) router.refresh();
      return true;
    } catch (problem) {
      setError(
        problem instanceof Error ? problem.message : 'İşlem tamamlanamadı.',
      );
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { run, busy, message, error, router };
}
