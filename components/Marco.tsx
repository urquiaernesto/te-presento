/** Base. Encabezado común de todas las pantallas. */
export function Marco({ children }: { children: React.ReactNode }) {
  return (
    <main>
      <article>
        <header>Builder Day · San Salvador</header>
        <h1>Te Presento</h1>
        {children}
      </article>
    </main>
  );
}
