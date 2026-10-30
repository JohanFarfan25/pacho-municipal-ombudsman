import type { AxiosError } from 'axios';

/** Cuerpo de error que devuelve la API de Laravel (422, 429, 403, …). */
export interface ApiErrorBody {
  message?: string;
  errors?: Record<string, string[]>;
}

/** Error de Axios con el cuerpo de error de la API tipado. */
export type ApiError = AxiosError<ApiErrorBody>;

/** Une el `message` y los `errors` de una respuesta 422 de Laravel en un solo texto. */
export const extractErrorMessage = (err: unknown, fallback: string): string => {
  const data = (err as ApiError)?.response?.data;
  const details = data?.errors
    ? Object.values(data.errors as Record<string, string[] | string>).flatMap(m => (Array.isArray(m) ? m : [String(m)]))
    : [];
  const unique = Array.from(new Set([data?.message, ...details].filter(Boolean)));
  return unique.length > 0 ? unique.join(' ') : fallback;
};
