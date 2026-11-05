# React + TypeScript + Vite

## Compartir el proyecto y exponer los puertos locales

Permite que otras personas abran el sitio que corre en tu equipo mediante un
túnel temporal de Cloudflare (`*.trycloudflare.com`). Solo se expone el
frontend (puerto 5173); Vite reenvía `/api`, `/sanctum` y `/storage` al
backend en `127.0.0.1:8000` (ver `vite.config.ts`).

### Requisitos

- [`cloudflared`](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/) instalado.
- En `frontend/.env` la API debe ir por el proxy de Vite (ruta relativa):

  ```env
  VITE_API_BASE_URL=/api
  ```

  Si usas `http://127.0.0.1:8000/api`, el sitio carga para ti pero no para
  quien entre por el túnel, porque `127.0.0.1` apunta a su propio equipo.
  Si cambias el `.env`, reinicia `npm run dev`.

### Pasos

1. Levantar el backend (terminal 1):

   ```bash
   cd ~/Documentos/Johan/PRACTICAS/proyecto/pacho-municipal-ombudsman/backend
   php artisan serve --host=127.0.0.1 --port=8000
   ```

2. Levantar el frontend (terminal 2):

   ```bash
   cd ~/Documentos/Johan/PRACTICAS/proyecto/pacho-municipal-ombudsman/frontend
   npm run dev
   ```

   `vite.config.ts` ya fija `host: "0.0.0.0"` y el puerto `5173`, así que no
   hace falta `-- --host 0.0.0.0`. Si el puerto 5173 está ocupado, Vite se
   detiene en lugar de usar otro puerto (`strictPort: true`); libéralo antes.

3. Abrir el túnel (terminal 3):

   ```bash
   cloudflared tunnel --url http://localhost:5173
   ```

4. En la salida de `cloudflared` busca la URL pública, con la forma
   `https://<palabras-aleatorias>.trycloudflare.com`, y compártela.

### Notas

- La URL cambia cada vez que abres el túnel y deja de funcionar al cerrar
  `cloudflared` (Ctrl+C).
- Cualquiera con el enlace puede entrar, incluido `/admin`; ciérralo cuando
  termines.
- Las imágenes y PDFs funcionan por el túnel porque `src/api/client.ts`
  convierte las URLs `http://127.0.0.1:8000/storage/...` que genera Laravel
  en rutas relativas `/storage/...`.

---

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```

You can also install [eslint-plugin-react-x](https://npmx.dev/package/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://npmx.dev/package/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```
