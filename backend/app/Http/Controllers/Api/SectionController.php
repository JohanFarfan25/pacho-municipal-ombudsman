<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Cms\StoreSectionContentRequest;
use App\Http\Requests\Cms\StoreSectionRequest;
use App\Models\Page;
use App\Models\Section;
use App\Models\SectionContent;
use App\Services\AuditService;
use App\Services\CmsSecurityService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SectionController extends Controller
{
    /**
     * Agregar una sección estructurada a una página.
     */
    public function store(StoreSectionRequest $request, Page $page): JsonResponse
    {
        $data = $request->validated();
        $data['page_id'] = $page->id;

        if (! isset($data['order'])) {
            $data['order'] = ($page->sections()->max('order') ?? 0) + 1;
        }

        $data['layout'] = $data['layout'] ?? '100';
        $data['is_visible'] = $data['is_visible'] ?? true;

        $section = Section::create($data);

        AuditService::log(
            action: 'section.created',
            modelType: Section::class,
            modelId: $section->id,
            newValues: [
                'page_id' => $page->id,
                'type' => $section->type,
                'layout' => $section->layout,
                'title' => $section->title,
            ]
        );

        return response()->json([
            'message' => 'Sección creada exitosamente.',
            'data' => $section,
        ], 201);
    }

    /**
     * Actualizar configuración y metadatos de una sección.
     */
    public function update(Request $request, Section $section): JsonResponse
    {
        $validated = $request->validate([
            'title' => ['nullable', 'string', 'max:255'],
            'type' => ['sometimes', 'in:banner,text_image,news,links_cards,contact_pqrsd,documents,logos_carousel,documents_catalog'],
            'layout' => ['nullable', 'in:100,50_50,33_33_33'],
            'is_visible' => ['boolean'],
            'order' => ['nullable', 'integer', 'min:0'],
        ]);

        $oldValues = $section->only(['title', 'layout', 'is_visible', 'order']);
        $section->update($validated);

        AuditService::log(
            action: 'section.updated',
            modelType: Section::class,
            modelId: $section->id,
            oldValues: $oldValues,
            newValues: $section->only(['title', 'layout', 'is_visible', 'order'])
        );

        return response()->json([
            'message' => 'Sección actualizada exitosamente.',
            'data' => $section,
        ]);
    }

    /**
     * Reordenar secciones en lote para una página.
     */
    public function reorder(Request $request, Page $page): JsonResponse
    {
        $validated = $request->validate([
            'sections' => ['required', 'array'],
            'sections.*.id' => ['required', 'integer', 'exists:sections,id'],
            'sections.*.order' => ['required', 'integer', 'min:0'],
        ]);

        foreach ($validated['sections'] as $item) {
            Section::where('id', $item['id'])
                ->where('page_id', $page->id)
                ->update(['order' => $item['order']]);
        }

        AuditService::log(
            action: 'sections.reordered',
            modelType: Page::class,
            modelId: $page->id,
            newValues: ['reordered_items_count' => count($validated['sections'])]
        );

        return response()->json([
            'message' => 'Orden de secciones actualizado exitosamente.',
        ]);
    }

    /**
     * Borrado lógico de una sección (SoftDeletes).
     */
    public function destroy(Section $section): JsonResponse
    {
        $sectionId = $section->id;
        $pageId = $section->page_id;

        $section->delete();

        AuditService::log(
            action: 'section.deleted',
            modelType: Section::class,
            modelId: $sectionId,
            oldValues: ['page_id' => $pageId, 'title' => $section->title, 'type' => $section->type]
        );

        return response()->json([
            'message' => 'Sección eliminada lógicamente del sistema.',
        ]);
    }

    /**
     * Agregar contenido estructurado a una sección con sanitización de seguridad preventiva.
     */
    public function storeContent(StoreSectionContentRequest $request, Section $section): JsonResponse
    {
        $data = $request->validated();
        $data['section_id'] = $section->id;

        // Sanitización estricta contra inyecciones XSS en el payload
        $data['payload'] = CmsSecurityService::sanitizePayload($data['payload']);

        if (! isset($data['order'])) {
            $data['order'] = ($section->sectionContents()->max('order') ?? 0) + 1;
        }

        $content = SectionContent::create($data);

        AuditService::log(
            action: 'section_content.created',
            modelType: SectionContent::class,
            modelId: $content->id,
            newValues: [
                'section_id' => $section->id,
                'content_type' => $content->content_type,
            ]
        );

        return response()->json([
            'message' => 'Contenido estructurado agregado exitosamente.',
            'data' => $content,
        ], 201);
    }

    /**
     * Actualizar contenido estructurado de una sección.
     */
    public function updateContent(Request $request, SectionContent $content): JsonResponse
    {
        $validated = $request->validate([
            'content_type' => ['nullable', 'in:text,image,news_item,card_link,normative_document,logo_link'],
            'payload' => ['nullable', 'array'],
            'order' => ['nullable', 'integer', 'min:0'],
        ]);

        if (isset($validated['payload'])) {
            $validated['payload'] = CmsSecurityService::sanitizePayload($validated['payload']);
        }

        $oldValues = $content->only(['content_type', 'payload', 'order']);
        $content->update($validated);

        AuditService::log(
            action: 'section_content.updated',
            modelType: SectionContent::class,
            modelId: $content->id,
            oldValues: $oldValues,
            newValues: $content->only(['content_type', 'payload', 'order'])
        );

        return response()->json([
            'message' => 'Contenido estructurado actualizado exitosamente.',
            'data' => $content,
        ]);
    }

    /**
     * Borrado lógico de contenido estructurado (SoftDeletes).
     */
    public function destroyContent(SectionContent $content): JsonResponse
    {
        $contentId = $content->id;
        $sectionId = $content->section_id;

        $content->delete();

        AuditService::log(
            action: 'section_content.deleted',
            modelType: SectionContent::class,
            modelId: $contentId,
            oldValues: ['section_id' => $sectionId, 'content_type' => $content->content_type]
        );

        return response()->json([
            'message' => 'Contenido eliminado lógicamente del sistema.',
        ]);
    }
}
