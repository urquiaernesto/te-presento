"use client";

import { useState, type FormEvent } from "react";
import { inscribirme } from "@/lib/cliente/api";
import type { DatosInscripcion } from "@/lib/inscripcion/registrar";
import type { VistaParticipante } from "@/lib/estado/tipos";

const CAMPOS: { campo: keyof DatosInscripcion; etiqueta: string; ayuda: string; largo?: boolean; max: number }[] = [
  { campo: "nombre", etiqueta: "Tu nombre de pila", ayuda: "Ej.: Ana", max: 80 },
  { campo: "ubicacion", etiqueta: "Dónde encontrarte", ayuda: "Ej.: Mesa 3, junto a la ventana", max: 160 },
  { campo: "oferta", etiqueta: "Qué ofrecés", ayuda: "Ej.: Automatizo cobros para pymes", largo: true, max: 2000 },
  { campo: "necesidad", etiqueta: "Qué necesitás", ayuda: "Ej.: Pierdo los viernes persiguiendo facturas", largo: true, max: 2000 },
];

/** Dueño #2. Nombre de pila, ubicación, oferta, necesidad -> inscribirme() de lib/cliente/api. 409 = ronda llena. */
export function FormularioInscripcion({ onVista }: { onVista: (v: VistaParticipante) => void }) {
  const [datos, setDatos] = useState<DatosInscripcion>({ nombre: "", ubicacion: "", oferta: "", necesidad: "" });
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [invalidos, setInvalidos] = useState<string[]>([]);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (enviando) return;
    setEnviando(true);
    setError(null);
    const r = await inscribirme(datos).catch(() => null);
    setEnviando(false);
    if (r?.ok) return onVista(r.vista);
    if (r?.status === 409) return setError("La ronda ya tiene a sus cinco participantes.");
    if (r?.status === 400) {
      setInvalidos(r.campos ?? []);
      return setError("Revisá los campos marcados.");
    }
    setError("No pudimos enviar tu inscripción. Probá de nuevo.");
  }

  return (
    <form onSubmit={enviar} noValidate>
      <p className="apagado">
        Contanos qué ofrecés y qué necesitás. Cuando seamos cinco, buscamos a quién te convendría conocer.
        Tu nombre y ubicación solo se comparten si las dos personas aceptan.
      </p>
      {CAMPOS.map(({ campo, etiqueta, ayuda, largo, max }) => {
        const props = {
          id: campo,
          name: campo,
          required: true,
          maxLength: max,
          placeholder: ayuda,
          value: datos[campo],
          "aria-invalid": invalidos.includes(campo) || undefined,
          onChange: (ev: { target: { value: string } }) => setDatos((d) => ({ ...d, [campo]: ev.target.value })),
        };
        return (
          <div key={campo}>
            <label htmlFor={campo}>{etiqueta}</label>
            {largo ? <textarea {...props} /> : <input {...props} autoComplete={campo === "nombre" ? "given-name" : "off"} />}
          </div>
        );
      })}
      {error && <p className="error" role="alert">{error}</p>}
      <button type="submit" disabled={enviando}>{enviando ? "Enviando…" : "Inscribirme"}</button>
    </form>
  );
}
