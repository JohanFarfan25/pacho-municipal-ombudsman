<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Cms\StoreFooterLogoRequest;
use App\Models\FooterLogo;
use App\Services\AuditService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Gestión de logos e iconos institucionales asociados al pie de página.
 *
 * Administra los logos de entidades relacionadas, portales aliados y otros
 * recursos institucionales que se muestran antes del footer en el portal
 * público, mediante el componente FooterLogosModule.tsx.
 *
 * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
 */
class FooterLogoController extends Controller
{
    /**
     * Listar los logos institucionales registrados para el pie de página.
     *
     * Recupera todos los logos ordenados ascendentemente según su posición
     * configurada, incluyendo los que actualmente no están visibles.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return \Illuminate\Http\JsonResponse
     */
    public function index(): JsonResponse
    {
        $logos = FooterLogo::query()->orderBy('order')->get();

        return response()->json(['data' => $logos]);
    }

    /**
     * Registrar un nuevo logo institucional para el pie de página.
     *
     * Valida y obtiene los datos autorizados mediante StoreFooterLogoRequest.
     * Si no se especifica una posición, asigna automáticamente el siguiente
     * valor del orden. Por defecto, el logo se registra como visible.
     * Registra la operación en el sistema de auditoría.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @param \App\Http\Requests\Cms\StoreFooterLogoRequest $request
     * @return \Illuminate\Http\JsonResponse
     */
    public function store(StoreFooterLogoRequest $request): JsonResponse
    {
        $data = $request->validated();

        if (! isset($data['order'])) {
            $data['order'] = (FooterLogo::max('order') ?? 0) + 1;
        }
        $data['is_visible'] = $data['is_visible'] ?? true;

        $logo = FooterLogo::create($data);

        AuditService::log(
            action: 'footer_logo.created',
            modelType: FooterLogo::class,
            modelId: $logo->id,
            newValues: $logo->only(['title', 'link_url', 'is_visible'])
        );

        return response()->json([
            'message' => 'Logo agregado exitosamente.',
            'data' => $logo,
        ], 201);
    }

    /**
     * Actualizar la información y configuración de un logo institucional.
     *
     * Permite modificar el título, la URL de destino, la imagen asociada,
     * el medio multimedia relacionado, la posición y el estado de visibilidad.
     * Registra los valores anteriores y posteriores de los campos auditados.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @param \Illuminate\Http\Request $request
     * @param \App\Models\FooterLogo $footerLogo
     * @return \Illuminate\Http\JsonResponse
     */
    public function update(Request $request, FooterLogo $footerLogo): JsonResponse
    {
        $validated = $request->validate([
            'title' => ['sometimes', 'required', 'string', 'max:255'],
            'link_url' => ['sometimes', 'required', 'string', 'max:255'],
            'image_url' => ['sometimes', 'required', 'string', 'max:255'],
            'media_id' => ['nullable', 'integer', 'exists:media,id'],
            'order' => ['nullable', 'integer', 'min:0'],
            'is_visible' => ['boolean'],
        ]);

        $oldValues = $footerLogo->only(['title', 'link_url', 'is_visible']);
        $footerLogo->update($validated);

        AuditService::log(
            action: 'footer_logo.updated',
            modelType: FooterLogo::class,
            modelId: $footerLogo->id,
            oldValues: $oldValues,
            newValues: $footerLogo->only(['title', 'link_url', 'is_visible'])
        );

        return response()->json([
            'message' => 'Logo actualizado exitosamente.',
            'data' => $footerLogo,
        ]);
    }

    /**
     * Actualizar el orden de visualización de varios logos institucionales.
     *
     * Recibe una colección de identificadores y posiciones, actualiza el orden
     * de cada logo y registra en auditoría la cantidad de elementos procesados.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @param \Illuminate\Http\Request $request
     * @return \Illuminate\Http\JsonResponse
     */
    public function reorder(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'logos' => ['required', 'array'],
            'logos.*.id' => ['required', 'integer', 'exists:footer_logos,id'],
            'logos.*.order' => ['required', 'integer', 'min:0'],
        ]);

        foreach ($validated['logos'] as $item) {
            FooterLogo::where('id', $item['id'])->update(['order' => $item['order']]);
        }

        AuditService::log(
            action: 'footer_logos.reordered',
            modelType: FooterLogo::class,
            newValues: ['reordered_items_count' => count($validated['logos'])]
        );

        return response()->json(['message' => 'Orden actualizado exitosamente.']);
    }

    /**
     * Eliminar lógicamente un logo institucional.
     *
     * Elimina el registro mediante el modelo FooterLogo y registra la operación
     * en auditoría, conservando el identificador y el título para su trazabilidad.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @param \App\Models\FooterLogo $footerLogo
     * @return \Illuminate\Http\JsonResponse
     */
    public function destroy(FooterLogo $footerLogo): JsonResponse
    {
        $id = $footerLogo->id;
        $title = $footerLogo->title;

        $footerLogo->delete();

        AuditService::log(
            action: 'footer_logo.deleted',
            modelType: FooterLogo::class,
            modelId: $id,
            oldValues: ['title' => $title]
        );

        return response()->json([
            'message' => 'Logo eliminado lógicamente del sistema.',
        ]);
    }

    /**
     * Consultar los logos visibles del pie de página para el portal público.
     *
     * Retorna únicamente los campos necesarios para su presentación,
     * excluye los logos ocultos y conserva el orden configurado.
     * Los resultados son consumidos por FooterLogosModule.tsx.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return \Illuminate\Http\JsonResponse
     */
    public function publicIndex(): JsonResponse
    {
        $logos = FooterLogo::query()
            ->where('is_visible', true)
            ->orderBy('order')
            ->get(['id', 'title', 'link_url', 'image_url']);

        return response()->json(['data' => $logos]);
    }
}
