# Te Presento

Cinco personas en el mismo salón escriben qué ofrecen y qué necesitan; un agente de IA propone como máximo una
presentación y cada integrante acepta o declina desde su teléfono. Especificación: [SPEC.md](SPEC.md) ·
contrato técnico: [docs/CONTRATO.md](docs/CONTRATO.md).

```bash
npm install
npm test            # pruebas contra las migraciones reales en PGlite
npm run typecheck
npm run dev
```

## Publicar

1. **Supabase.** Aplicá en orden, en el SQL editor o con `supabase db push`, todas las migraciones de
   `supabase/migrations/` (`0001`, `0010`, `0020`, `0030`, `0035`, `0040`). En *Settings → Data API*, dejá apagadas
   las concesiones automáticas: solo `service_role` usa la base (docs/CONTRATO.md §10).
2. **Vercel.** Importá el repositorio (Next.js, sin cambios de build) y cargá como variables de entorno de
   servidor las de [.env.example](.env.example): `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `OPENAI_API_KEY`,
   `OPENAI_MODEL` (opcional, por defecto `gpt-6-luna`) y `COORDINATOR_TOKEN`. Ninguna lleva `NEXT_PUBLIC_`.
3. **Ronda limpia** antes de cada ensayo:
   ```bash
   curl -X POST "$URL/api/coordinador/nueva-ronda" -H "Authorization: Bearer $COORDINATOR_TOKEN"
   ```
4. **Si la selección falla** (los teléfonos quedan en «buscando» por más de ~1 minuto), reintentá. Corre como
   máximo una selección; las inscripciones se conservan:
   ```bash
   curl -X POST "$URL/api/coordinador/reintentar" -H "Authorization: Bearer $COORDINATOR_TOKEN"
   # → { "reservada": true, "estado": "propuesta" | "sin_coincidencia" | "error_seleccion" }
   ```
   `reservada: false` con `estado: "seleccionando"` significa que una selección sigue en curso: esperá y repetí.
