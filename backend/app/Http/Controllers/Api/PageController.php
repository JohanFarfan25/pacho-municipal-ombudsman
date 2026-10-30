<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Cms\StorePageRequest;
use App\Http\Requests\Cms\UpdatePageRequest;
use App\Models\Page;
use App\Services\AuditService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class PageController extends Controller
{

    /**
     * Listado administrativo de páginas institucionales.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @param \Illuminate\Http\Request $request
     * @return \Illuminate\Http\JsonResponse
     */
    public function index(Request $request): JsonResponse
    {
        $query = Page::query()->with('creator:id,name');

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        if ($request->filled('search')) {
            $search = $request->input('search');
            $query->where(function ($q) use ($search) {
                $q->where('title', 'like', "%{$search}%")
                    ->orWhere('slug', 'like', "%{$search}%")
                    ->orWhere('summary', 'like', "%{$search}%");
            });
        }

        $pages = $query->orderBy('order', 'asc')
            ->orderBy('updated_at', 'desc')
            ->paginate($request->integer('per_page', 15));

        return response()->json($pages);
    }


    /**
     * Crear una nueva página institucional.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @param \Illuminate\Http\Request $request
     * @return \Illuminate\Http\JsonResponse
     */
    public function store(StorePageRequest $request): JsonResponse
    {
        $data = $request->validated();

        if (empty($data['slug'])) {
            $baseSlug = Str::slug($data['title']);
            $slug = $baseSlug;
            $counter = 1;
            while (Page::where('slug', $slug)->exists()) {
                $slug = "{$baseSlug}-{$counter}";
                $counter++;
            }
            $data['slug'] = $slug;
        }

        $data['created_by'] = auth()->id();
        $data['status'] = $data['status'] ?? 'draft';

        if ($data['status'] !== 'draft' && ! $request->user()->can('pages.publish')) {
            return response()->json([
                'message' => 'No tiene permiso para crear la página con un estado distinto a borrador.',
            ], 403);
        }
        $data['order'] = $data['order'] ?? 0;

        if ($data['status'] === 'published') {
            $data['published_at'] = now();
        }

        $page = Page::create($data);

        AuditService::log(
            action: 'page.created',
            modelType: Page::class,
            modelId: $page->id,
            newValues: [
                'title' => $page->title,
                'slug' => $page->slug,
                'status' => $page->status,
            ]
        );

        return response()->json([
            'message' => 'Página creada exitosamente.',
            'data' => $page,
        ], 201);
    }

    /**
     * Detalle administrativo de una página con sus secciones y contenidos.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @param \App\Models\Page $page
     * @return \Illuminate\Http\JsonResponse
     */
    public function show(Page $page): JsonResponse
    {
        // Se usa sectionContents (JSON: section_contents), la clave que consume el frontend.
        $page->load(['creator:id,name', 'updater:id,name', 'sections.sectionContents']);

        return response()->json(['data' => $page]);
    }

    /**
     * Actualizar los datos generales de una página institucional.
     * El cambio de estado se gestiona en updateStatus().
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @param \App\Http\Requests\Cms\UpdatePageRequest $request
     * @param \App\Models\Page $page
     * @return \Illuminate\Http\JsonResponse
     */
    public function update(UpdatePageRequest $request, Page $page): JsonResponse
    {
        $data = $request->validated();

        if (isset($data['status']) && $data['status'] !== $page->status && ! $request->user()->can('pages.publish')) {
            return response()->json([
                'message' => 'No tiene permiso para cambiar el estado de la página.',
            ], 403);
        }
        unset($data['status']);

        $oldValues = $page->only(array_keys($data));

        $data['updated_by'] = auth()->id();
        $page->update($data);

        AuditService::log(
            action: 'page.updated',
            modelType: Page::class,
            modelId: $page->id,
            oldValues: $oldValues,
            newValues: $page->only(array_keys($oldValues))
        );

        return response()->json([
            'message' => 'Página actualizada exitosamente.',
            'data' => $page->fresh(),
        ]);
    }

    /**
     * Cambiar el estado de publicación de una página (borrador, publicada, archivada).
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @param \Illuminate\Http\Request $request
     * @param \App\Models\Page $page
     * @return \Illuminate\Http\JsonResponse
     */
    public function updateStatus(Request $request, Page $page): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['required', 'in:draft,published,archived'],
        ]);

        $oldStatus = $page->status;

        $page->status = $validated['status'];
        $page->updated_by = auth()->id();

        if ($validated['status'] === 'published' && ! $page->published_at) {
            $page->published_at = now();
        }

        $page->save();

        AuditService::log(
            action: 'page.status_changed',
            modelType: Page::class,
            modelId: $page->id,
            oldValues: ['status' => $oldStatus],
            newValues: ['status' => $page->status, 'published_at' => $page->published_at]
        );

        return response()->json([
            'message' => 'Estado de la página actualizado exitosamente.',
            'data' => $page,
        ]);
    }

    /**
     * Eliminar lógicamente una página (SoftDeletes); el registro se conserva.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @param \App\Models\Page $page
     * @return \Illuminate\Http\JsonResponse
     */
    public function destroy(Page $page): JsonResponse
    {
        $page->delete();

        AuditService::log(
            action: 'page.deleted',
            modelType: Page::class,
            modelId: $page->id,
            oldValues: [
                'title' => $page->title,
                'slug' => $page->slug,
                'status' => $page->status,
            ]
        );

        return response()->json(['message' => 'Página eliminada exitosamente.']);
    }

    /**
     * Consulta pública de una página publicada por su slug (portal institucional).
     * Incluye las secciones visibles con sus contenidos (section_contents) y los
     * documentos asociados no derogados, del más reciente al más antiguo.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @param string $slug
     * @return \Illuminate\Http\JsonResponse
     */
    public function showPublic(string $slug): JsonResponse
    {
        $page = Page::published()
            ->where('slug', $slug)
            ->with([
                'sections' => fn ($q) => $q->where('is_visible', true),
                'sections.sectionContents',
                'documents' => fn ($q) => $q->where('validity', '!=', 'derogada')->orderByDesc('created_at'),
            ])
            ->first();

        if (! $page) {
            return response()->json([
                'message' => 'Página institucional no encontrada o no disponible públicamente.',
            ], 404);
        }

        return response()->json(['data' => $page]);
    }
}
