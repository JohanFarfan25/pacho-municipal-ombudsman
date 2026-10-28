/**
 * Cliente HTTP centralizado para el consumo de la API REST institucional.
 *
 * Configura la comunicación entre el frontend y el backend, incluyendo
 * los encabezados predeterminados, la incorporación del token de
 * autenticación y el manejo centralizado de respuestas HTTP no autorizadas.
 *
 * El cliente permite centralizar la configuración de Axios y mantener
 * un comportamiento uniforme en las solicitudes realizadas desde la
 * aplicación frontend.
 *
 * @author Johan Alexander Farfán Sierra
 * @email johanfarfan25@gmail.com
 * @since 2026
 */

import axios from "axios";

/**
 * URL base para las solicitudes dirigidas a la API REST.
 *
 * Obtiene su valor de la variable de entorno `VITE_API_BASE_URL`.
 * Si esta variable no está definida, utiliza la URL local del backend
 * con el prefijo `/api`.
 *
 * @constant
 */
const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000/api";

/**
 * Instancia centralizada de Axios para consumir los servicios de la API.
 *
 * Configura la URL base y los encabezados predeterminados para el
 * intercambio de información en formato JSON.
 *
 * @constant
 */
export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
});

/**
 * Interceptor de solicitudes HTTP.
 *
 * Consulta el token de autenticación almacenado en `localStorage`.
 * Si existe, lo adjunta al encabezado `Authorization` utilizando
 * el esquema de autenticación Bearer.
 *
 * Cuando ocurre un error durante la configuración de la solicitud,
 * lo propaga mediante una promesa rechazada.
 */
apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("auth_token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  },
);

/**
 * Interceptor de respuestas HTTP.
 *
 * Devuelve las respuestas exitosas sin modificaciones. Cuando se recibe
 * una respuesta HTTP 401 (Unauthorized), verifica que la ruta actual
 * no corresponda al inicio de sesión administrativo.
 *
 * Si la ruta no corresponde a `/admin/login`, elimina las credenciales
 * almacenadas localmente y emite el evento `auth:unauthorized`.
 *
 * Este evento permite notificar al `AuthContext` para que sincronice
 * el estado de autenticación en memoria y a `ProtectedRoute` para que
 * gestione la redirección al inicio de sesión.
 *
 * Los errores se propagan mediante una promesa rechazada para que
 * puedan ser gestionados por los componentes o servicios consumidores.
 */
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      // Si el token expiró o es inválido en una ruta protegida
      if (!window.location.pathname.startsWith("/admin/login")) {
        localStorage.removeItem("auth_token");
        localStorage.removeItem("auth_user");
        // Avisar al AuthContext para que limpie su estado en memoria y
        // ProtectedRoute redirija a /admin/login.
        window.dispatchEvent(new Event("auth:unauthorized"));
      }
    }
    return Promise.reject(error);
  },
);
