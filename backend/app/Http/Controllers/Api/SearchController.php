<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Document;
use App\Models\MenuItem;
use App\Models\Page;
use App\Models\SectionContent;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SearchController extends Controller
{
    /**
     * Buscador general del portal: no solo busca en el título de la página,
     * sino en lo que de verdad se ve dentro de ella (encabezados, textos,
     * tarjetas, noticias...) mediante JSON_SEARCH sobre el payload de cada
     * bloque de contenido. También busca en documentos oficiales y en las
     * etiquetas del menú de navegación (otra cosa visible en toda página).
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @param Request $request
     * @return \Illuminate\Http\JsonResponse
     */
    public function search(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'q' => ['required', 'string', 'min:2', 'max:100'],
        ]);
        $term = $validated['q'];
        $likeTerm = "%{$term}%";

        // 1. Coincidencias por metadatos propios de la página (título, resumen...)
        $titleMatches = Page::published()
            ->where(function ($q) use ($likeTerm) {
                $q->where('title', 'like', $likeTerm)
                    ->orWhere('summary', 'like', $likeTerm)
                    ->orWhere('meta_description', 'like', $likeTerm);
            })
            ->get(['id', 'title', 'slug', 'summary']);

        // 2. Coincidencias dentro del contenido visible de cada sección:
        // JSON_SEARCH encuentra el término en cualquier campo del payload
        // (encabezado, cuerpo, título de tarjeta, resumen de noticia...) sin
        // acoplarse a la forma particular de cada content_type, y
        // JSON_EXTRACT recupera el texto exacto que hizo match para mostrarlo.
        $contentMatches = SectionContent::query()
            ->join('sections', 'sections.id', '=', 'section_contents.section_id')
            ->join('pages', 'pages.id', '=', 'sections.page_id')
            ->whereNull('sections.deleted_at')
            ->whereNull('pages.deleted_at')
            ->where('sections.is_visible', true)
            ->where('pages.status', 'published')
            ->whereNotNull('pages.published_at')
            ->where('pages.published_at', '<=', now())
            ->whereRaw("JSON_SEARCH(section_contents.payload, 'one', ?) IS NOT NULL", [$likeTerm])
            ->select(['pages.id as page_id', 'pages.title as page_title', 'pages.slug as page_slug'])
            ->selectRaw(
                "JSON_UNQUOTE(JSON_EXTRACT(section_contents.payload, JSON_UNQUOTE(JSON_SEARCH(section_contents.payload, 'one', ?)))) as snippet",
                [$likeTerm]
            )
            ->limit(20)
            ->get();

        // Combinar: una página puede aparecer por su título o por su
        // contenido, pero solo se muestra una vez (con el fragmento de
        // contenido como pista de por qué apareció, si no fue por el título).
        $pages = [];
        foreach ($titleMatches as $page) {
            $pages[$page->id] = [
                'id' => $page->id,
                'title' => $page->title,
                'slug' => $page->slug,
                'snippet' => $page->summary,
            ];
        }
        foreach ($contentMatches as $match) {
            if (isset($pages[$match->page_id])) {
                continue;
            }
            $snippet = trim(html_entity_decode(strip_tags((string) $match->snippet)));
            if ($snippet === '' || mb_strlen($snippet) > 300) {
                // Un match dentro de un bloque de texto muy largo no cabe
                // como fragmento legible; se muestra igual la página, sin cita.
                $snippet = null;
            }
            $pages[$match->page_id] = [
                'id' => $match->page_id,
                'title' => $match->page_title,
                'slug' => $match->page_slug,
                'snippet' => $snippet,
            ];
        }
        $pages = array_slice(array_values($pages), 0, 10);

        // 3. Documentos oficiales
        $documents = Document::query()
            ->where('validity', '!=', 'derogada')
            ->where(function ($q) use ($likeTerm) {
                $q->where('title', 'like', $likeTerm)
                    ->orWhere('description', 'like', $likeTerm)
                    ->orWhere('norm_type', 'like', $likeTerm);
            })
            ->orderByExpedition()
            ->limit(8)
            ->get(['id', 'title', 'description', 'norm_type', 'file_format', 'file_path']);

        // 4. Enlaces del menú de navegación (visibles en toda página del portal)
        $menuItems = MenuItem::query()
            ->where('is_active', true)
            ->where('title', 'like', $likeTerm)
            ->limit(5)
            ->get(['id', 'title', 'url']);

        return response()->json([
            'data' => [
                'pages' => $pages,
                'documents' => $documents,
                'menu_items' => $menuItems,
            ],
        ]);
    }
}
