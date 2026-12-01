export default function Loading() {
  return (
    <main className="shell state" aria-busy="true">
      <div className="loader" role="status" aria-label="Yükleniyor" />
    </main>
  );
}
