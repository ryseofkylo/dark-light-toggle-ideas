# Eclipse

Un interruptor claro/oscuro a pantalla completa. La luna tapa el sol, saltan chispas, y unas miles quedan como
las estrellas reales del cielo de Mendoza de esa noche.

En desarrollo: las formas todavía son planas. El estado está en [docs/PROGRESS.md](docs/PROGRESS.md) y los créditos en [CREDITS.md](CREDITS.md).

## Probarlo

Hace falta Node 22.12 o posterior.

```powershell
npm ci
npm run dev
```

## Modo de prueba

Con `?test=1` se pueden fijar valores por URL. Ejemplo: `/?test=1&date=2026-07-09&time=23:30&progress=1&burst=0.4`

| Parámetro | Valores |
|---|---|
| `date`, `time` | `AAAA-MM-DD` y `HH:MM`, hora de Mendoza. Si a esa hora es de día, se usan las 22:00 |
| `progress`, `burst` | de 0 a 1 |
| `quality` | `low`, `medium`, `high` |
| `backend` | `webgl` fuerza WebGL 2 |

## Verificar

```powershell
npx playwright install chromium
npm run verify
```

`node scripts/break-verify.mjs` mete errores a propósito y confirma que las pruebas los detectan.
`node scripts/build-stars.mjs` vuelve a generar el catálogo de estrellas.
