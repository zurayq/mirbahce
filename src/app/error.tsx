'use client';
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="shell state">
      <h1>Bir sorun oluştu</h1>
      <p>Sayfa şu anda yüklenemiyor.</p>
      <button className="button button-dark" onClick={reset}>
        Tekrar deneyin
      </button>
    </main>
  );
}
