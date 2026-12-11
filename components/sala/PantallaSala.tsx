"use client";

import { useEffect, useState } from "react";
import type { ResumenSala } from "@/app/api/sala/route";

const TITULARES: Record<string, { titulo: string; detalle: string }> = {
  esperando: { titulo: "Se abren los lugares", detalle: "Escaneá el código y contá qué ofrecés y qué necesitás." },
  seleccionando: { titulo: "La IA está leyendo la sala…", detalle: "Busca la pareja que más se puede ayudar entre las cinco personas." },
  propuesta: { titulo: "¡Hay una coincidencia!", detalle: "Dos personas recibieron una invitación privada. Nadie sabe quién es hasta que ambos digan «sí»." },
  presentada: { titulo: "¡Se presentaron!", detalle: "Las dos dijeron «sí»: ahora cada una ve el nombre y la ubicación de la otra. Buscalas en la sala." },
  cerrada: { titulo: "Esta vez no fue", detalle: "Alguien prefirió no conocerse. Nadie supo quién, y está bien." },
  sin_coincidencia: { titulo: "Nadie encajaba esta vez", detalle: "La IA prefirió no forzar una presentación. Abrimos otra ronda." },
  error_seleccion: { titulo: "Reintentando…", detalle: "El coordinador vuelve a pedir la selección." },
  sin_ronda: { titulo: "Preparando la sala", detalle: "En un momento se abre la primera ronda." },
};

export function PantallaSala() {
  const [r, setR] = useState<ResumenSala | null>(null);
  const [url, setUrl] = useState("");

  useEffect(() => {
    setUrl(window.location.origin);
    const cargar = () =>
      fetch("/api/sala", { cache: "no-store" })
        .then((x) => (x.ok ? x.json() : null))
        .then((d) => d && setR(d))
        .catch(() => {});
    void cargar();
    const id = setInterval(cargar, 2000);
    return () => clearInterval(id);
  }, []);

  const estado = r?.estado ?? "sin_ronda";
  const t = TITULARES[estado] ?? TITULARES.sin_ronda;
  const cupo = r?.cupo ?? 5;
  const enPareja = estado === "propuesta" || estado === "presentada";
  const qr = url ? `https://api.qrserver.com/v1/create-qr-code/?size=360x360&margin=8&data=${encodeURIComponent(url)}` : "";

  return (
    <main className="sala" data-estado={estado}>
      <header className="sala-cabeza">
        <p className="sala-marca">Te Presento</p>
        <p className="sala-sub">Builder Day San Salvador · Supabase + OpenAI</p>
      </header>

      <ol className="sala-pasos">
        <li><b>1</b> Cinco personas escanean y escriben qué <em>ofrecen</em> y qué <em>necesitan</em>.</li>
        <li><b>2</b> Una IA lee la sala y elige <em>la</em> pareja que más se puede ayudar.</li>
        <li><b>3</b> Las dos reciben una invitación privada. Solo si <em>ambas</em> dicen «sí», se revelan nombre y ubicación.</li>
      </ol>

      <section className="sala-centro">
        <div className={`sala-anillo${estado === "seleccionando" ? " girando" : ""}`} aria-label={`${r?.inscritos ?? 0} de ${cupo} lugares ocupados`}>
          {Array.from({ length: cupo }, (_, i) => {
            const ocupado = i < (r?.inscritos ?? 0);
            const elegido = enPareja && i < 2;
            const unido = estado === "presentada" && i < 2;
            const ang = (i / cupo) * 2 * Math.PI - Math.PI / 2;
            const x = unido ? (i === 0 ? -14 : 14) : Math.cos(ang) * 150;
            const y = unido ? 0 : Math.sin(ang) * 150;
            return (
              <span
                key={i}
                className={`sala-punto${ocupado ? " ocupado" : ""}${elegido ? " elegido" : ""}`}
                style={{ transform: `translate(${x}px, ${y}px)` }}
              />
            );
          })}
          <div className="sala-cuenta">
            <strong>{r?.inscritos ?? 0}</strong>
            <span>de {cupo}</span>
          </div>
        </div>
        <div className="sala-texto">
          <h1>{t.titulo}</h1>
          <p>{t.detalle}</p>
          {estado === "propuesta" && <p className="sala-chip">{r?.aceptaciones ?? 0} de 2 ya respondieron «sí»</p>}
        </div>
      </section>

      {(r?.tarjetas?.length ?? 0) > 0 && (
        <section className="sala-tarjetas" aria-label="Lo que hay en la sala, sin nombres">
          {r!.tarjetas.map((c, i) => (
            <article key={i} className="sala-tarjeta" style={{ animationDelay: `${i * 120}ms` }}>
              <p><span>Ofrece</span>{c.oferta}</p>
              <p><span>Busca</span>{c.necesidad}</p>
            </article>
          ))}
        </section>
      )}

      <footer className="sala-pie">
        <div className="sala-qr">
          {qr && <img src={qr} alt={`Código QR para ${url}`} width={180} height={180} />}
          <span>{url.replace(/^https?:\/\//, "")}</span>
        </div>
        <dl className="sala-cifras">
          <div><dt>Personas inscritas hoy</dt><dd>{r?.personas ?? 0}</dd></div>
          <div><dt>Rondas</dt><dd>{r?.rondas ?? 0}</dd></div>
          <div><dt>Presentaciones logradas</dt><dd>{r?.presentaciones ?? 0}</dd></div>
        </dl>
        <p className="sala-privacidad">🔒 Nombres y ubicaciones solo se revelan cuando las dos personas aceptan.</p>
      </footer>
    </main>
  );
}
