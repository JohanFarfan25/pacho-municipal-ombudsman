<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Cms\StoreMenuItemRequest;
use App\Models\Menu;
use App\Models\MenuItem;
use App\Models\Page;
use App\Services\AuditService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class MenuController extends Controller
{
    /**
     * Endpoint público para renderizado del árbol jerárquico de navegación institucional.
     * Entrega únicamente ítems activos con estructura de máximo 2 niveles.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @param $code
     * @return \Illuminate\Http\JsonResponse
     */
    public function showPublic(string $code): JsonResponse
    {
        $menu = Menu::where('code', $code)->first();

        if (! $menu) {
            return response()->json([
                'message' => 'Menú no encontrado.',
            ], 404);
        }

        $items = MenuItem::where('menu_id', $menu->id)
            ->whereNull('parent_id')
            ->where('is_active', true)
            ->orderBy('order', 'asc')
            ->with([
                'children' => function ($query) {
                    $query->where('is_active', true)->orderBy('order', 'asc');
                },
            ])
            ->get();

        return response()->json([
            'menu' => [
                'name' => $menu->name,
                'code' => $menu->code,
            ],
            'items' => $items,
        ]);
    }

    /**
     * Listado administrativo de todos los menús con sus ítems jerárquicos.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return \Illuminate\Http\JsonResponse
     */
    public function index(): JsonResponse
    {
        $menus = Menu::with(['items'])->get();

        return response()->json(['data' => $menus]);
    }

    /**
     * Crear un nuevo contenedor de menú institucional.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @param \Illuminate\Http\Request $request
     * @return \Illuminate\Http\JsonResponse
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'code' => ['required', 'string', 'max:50', 'unique:menus,code'],
            'description' => ['nullable', 'string', 'max:255'],
        ]);

        $menu = Menu::create($validated);

        AuditService::log(
            action: 'menu.created',
            modelType: Menu::class,
            modelId: $menu->id,
            newValues: ['name' => $menu->name, 'code' => $menu->code]
        );

        return response()->json([
            'message' => 'Menú institucional creado exitosamente.',
            'data' => $menu,
        ], 201);
    }

    /**
     * Consultar detalle de un menú específico.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return \Illuminate\Http\JsonResponse
     */
    public function show(Menu $menu): JsonResponse
    {
        $menu->load('items');

        return response()->json(['data' => $menu]);
    }

    /**
     * Actualizar configuración de un menú.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return \Illuminate\Http\JsonResponse
     */
    public function update(Request $request, Menu $menu): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:100'],
            'description' => ['nullable', 'string', 'max:255'],
        ]);

        $oldValues = $menu->only(['name', 'description']);
        $menu->update($validated);

        AuditService::log(
            action: 'menu.updated',
            modelType: Menu::class,
            modelId: $menu->id,
            oldValues: $oldValues,
            newValues: $menu->only(['name', 'description'])
        );

        return response()->json([
            'message' => 'Menú actualizado exitosamente.',
            'data' => $menu,
        ]);
    }

    /**
     * Eliminar un menú institucional.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return \Illuminate\Http\JsonResponse
     */
    public function destroy(Menu $menu): JsonResponse
    {
        $menuId = $menu->id;
        $name = $menu->name;

        $menu->delete();

        AuditService::log(
            action: 'menu.deleted',
            modelType: Menu::class,
            modelId: $menuId,
            oldValues: ['name' => $name]
        );

        return response()->json([
            'message' => 'Menú institucional eliminado.',
        ]);
    }

    /**
     * Agregar un ítem al menú con validación técnica de profundidad máxima de 2 niveles.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @param \Illuminate\Http\Request $request
     * @param Menu $menu
     * @return \Illuminate\Http\JsonResponse
     */
    public function storeItem(StoreMenuItemRequest $request, Menu $menu): JsonResponse
    {
        $data = $request->validated();
        $data['menu_id'] = $menu->id;

        if (! isset($data['order'])) {
            $data['order'] = ($menu->allItems()->where('parent_id', $data['parent_id'] ?? null)->max('order') ?? 0) + 1;
        }

        $data['parent_id'] = $data['parent_id'] ?? null;
        $data['is_active'] = $data['is_active'] ?? true;
        $data['target'] = $data['target'] ?? '_self';

        // Un ítem vinculado a una página institucional siempre navega a su
        // ruta pública del CMS: la URL no se escribe a mano, se deriva del slug.
        if (! empty($data['page_id'])) {
            $page = Page::findOrFail($data['page_id']);
            $data['url'] = $this->resolvePageUrl($page, $data['parent_id']);
        }

        $item = MenuItem::create($data);

        AuditService::log(
            action: 'menu_item.created',
            modelType: MenuItem::class,
            modelId: $item->id,
            newValues: ['menu_id' => $menu->id, 'title' => $item->title, 'url' => $item->url]
        );

        return response()->json([
            'message' => 'Ítem de menú creado exitosamente.',
            'data' => $item,
        ], 201);
    }

    /**
     * Actualizar un ítem de menú.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @param \Illuminate\Http\Request $request
     * @param MenuItem $item
     * @return \Illuminate\Http\JsonResponse
     */
    public function updateItem(Request $request, MenuItem $item): JsonResponse
    {
        $validated = $request->validate([
            'title' => ['sometimes', 'required', 'string', 'max:150'],
            'url' => ['nullable', 'string', 'max:500'],
            'page_id' => ['nullable', 'exists:pages,id'],
            'parent_id' => ['nullable', 'exists:menu_items,id'],
            'target' => ['nullable', 'in:_self,_blank'],
            'order' => ['nullable', 'integer', 'min:0'],
            'is_active' => ['boolean'],
        ]);

        // Igual que en la creación: el padre debe ser del mismo menú, no puede
        // ser el propio ítem y la jerarquía no puede superar dos niveles (un
        // ítem que ya tiene hijos tampoco puede pasar a ser hijo de otro).
        if (! empty($validated['parent_id'])) {
            $parent = MenuItem::find($validated['parent_id']);
            $error = match (true) {
                $parent->id == $item->id => 'Un ítem de menú no puede ser su propio ítem superior.',
                $parent->menu_id != $item->menu_id => 'El ítem superior debe pertenecer al mismo menú.',
                $parent->parent_id !== null, $item->children()->exists() => 'La estructura jerárquica de menús permite un máximo de dos (2) niveles de profundidad.',
                default => null,
            };

            if ($error) {
                return response()->json([
                    'message' => $error,
                    'errors' => ['parent_id' => [$error]],
                ], 422);
            }
        }

        // Igual que en la creación: si el ítem queda vinculado a una página,
        // su URL se deriva del slug en vez de aceptar la que llegue del formulario.
        if (array_key_exists('page_id', $validated) && $validated['page_id']) {
            $page = Page::findOrFail($validated['page_id']);
            $parentId = array_key_exists('parent_id', $validated) ? $validated['parent_id'] : $item->parent_id;
            $validated['url'] = $this->resolvePageUrl($page, $parentId);
        }

        $oldValues = $item->only(['title', 'url', 'parent_id', 'page_id', 'is_active', 'order']);
        $item->update($validated);

        AuditService::log(
            action: 'menu_item.updated',
            modelType: MenuItem::class,
            modelId: $item->id,
            oldValues: $oldValues,
            newValues: $item->only(['title', 'url', 'parent_id', 'page_id', 'is_active', 'order'])
        );

        return response()->json([
            'message' => 'Ítem de menú actualizado exitosamente.',
            'data' => $item,
        ]);
    }

    /**
     * Eliminar un ítem de menú.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @param MenuItem $item
     * @return \Illuminate\Http\JsonResponse
     */
    public function destroyItem(MenuItem $item): JsonResponse
    {
        $itemId = $item->id;
        $oldValues = $item->only(['menu_id', 'title', 'url']);
        $item->delete();

        AuditService::log(
            action: 'menu_item.deleted',
            modelType: MenuItem::class,
            modelId: $itemId,
            oldValues: $oldValues
        );

        return response()->json([
            'message' => 'Ítem de menú eliminado exitosamente.',
        ]);
    }

    /**
     * Reordenar ítems de menú en lote.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @param \Illuminate\Http\Request $request
     * @param Menu $menu
     * @return \Illuminate\Http\JsonResponse
     */
    public function reorderItems(Request $request, Menu $menu): JsonResponse
    {
        $validated = $request->validate([
            'items' => ['required', 'array'],
            'items.*.id' => ['required', 'integer', 'exists:menu_items,id'],
            'items.*.order' => ['required', 'integer', 'min:0'],
        ]);

        foreach ($validated['items'] as $entry) {
            MenuItem::where('id', $entry['id'])
                ->where('menu_id', $menu->id)
                ->update(['order' => $entry['order']]);
        }

        AuditService::log(
            action: 'menu_items.reordered',
            modelType: Menu::class,
            modelId: $menu->id,
            newValues: ['reordered_items_count' => count($validated['items'])]
        );

        return response()->json([
            'message' => 'Orden de ítems de menú actualizado exitosamente.',
        ]);
    }

    /**
     * Derivar la URL pública de un ítem vinculado a una página, según su
     * posición en la jerarquía: un ítem de nivel superior navega directo a
     * su página («/slug»); un ítem de submenú anida bajo el segmento de su
     * padre («/padre/slug»), igual que ya ocurría con las páginas institucionales.
     * @param Page $page
     * @param $parentId
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     */
    private function resolvePageUrl(Page $page, ?int $parentId): string
    {
        if ($parentId) {
            $parent = MenuItem::find($parentId);
            if ($parent) {
                return '/' . Str::slug($parent->title) . "/{$page->slug}";
            }
        }

        return "/{$page->slug}";
    }
}
