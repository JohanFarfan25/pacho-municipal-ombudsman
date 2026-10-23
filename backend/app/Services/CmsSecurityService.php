<?php

namespace App\Services;

class CmsSecurityService
{
    /**
     * Sanitizar recursivamente cadenas y arreglos en el payload de contenido para prevenir XSS.
     * Elimina etiquetas no deseadas, scripts, iframes, atributos on* y esquemas javascript:.
     * 
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     */
    public static function sanitizePayload(mixed $data): mixed
    {
        if (is_string($data)) {
            return self::sanitizeString($data);
        }

        if (is_array($data)) {
            $sanitized = [];
            foreach ($data as $key => $value) {
                $sanitized[$key] = self::sanitizePayload($value);
            }
            return $sanitized;
        }

        return $data;
    }

    /**
     * Sanitizar una cadena de texto o fragmento HTML.
     * 
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     */
    public static function sanitizeString(string $input): string
    {
        // 1. Eliminar etiquetas peligrosas completas (con contenido) y sueltas:
        //    script, iframe, object, embed, style, form, base, meta, link, svg.
        $dangerous = 'script|iframe|object|embed|style|form|base|meta|link|svg';
        $clean = preg_replace('/<(' . $dangerous . ')\b[^>]*>(.*?)<\/\1\s*>/is', '', $input);
        $clean = preg_replace('/<\/?(' . $dangerous . ')\b[^>]*>/is', '', $clean);

        // 2. Eliminar eventos de JavaScript en línea (onclick, onerror, onload, etc.)
        $clean = preg_replace('/\bon[a-z]+\s*=\s*("[^"]*"|\'[^\']*\'|[^\s>]+)/i', '', $clean);

        // 3. Neutralizar atributos de URL (href, src, action, formaction, xlink:href)
        //    cuyo valor, ya decodificadas las entidades HTML y quitados espacios y
        //    caracteres de control, use un pseudoprotocolo javascript:, vbscript: o data:.
        //    Cubre valores con comillas dobles, simples o sin comillas.
        $clean = preg_replace_callback(
            '/\b(href|src|action|formaction|xlink:href)\s*=\s*("[^"]*"|\'[^\']*\'|[^\s>]+)/i',
            function (array $m) {
                $value = trim($m[2], '"\'');
                $decoded = html_entity_decode($value, ENT_QUOTES | ENT_HTML5, 'UTF-8');
                $normalized = strtolower(preg_replace('/[\x00-\x20]+/', '', $decoded));

                if (preg_match('/^(javascript|vbscript|data):/', $normalized)) {
                    return $m[1] . '="#"';
                }

                return $m[0];
            },
            $clean
        );

        return trim($clean);
    }
}
