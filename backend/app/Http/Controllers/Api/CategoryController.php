<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Services\AuditService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class CategoryController extends Controller
{
    /**
     * Listado de categorías disponibles para clasificar contenido (ej. noticias).
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return \Illuminate\Http\JsonResponse
     */
    public function index(): JsonResponse
    {
        return response()->json([
            'data' => Category::orderBy('name')->get(),
        ]);
    }

    /**
     * Crear una nueva categoría.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return \Illuminate\Http\JsonResponse
     * @param Request $request
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'slug' => ['nullable', 'string', 'max:120', 'unique:categories,slug'],
        ]);

        $validated['slug'] = $this->resolveSlug($validated['slug'] ?? null, $validated['name']);

        $category = Category::create($validated);

        AuditService::log(
            action: 'category.created',
            modelType: Category::class,
            modelId: $category->id,
            newValues: $category->only(['name', 'slug'])
        );

        return response()->json([
            'message' => 'Categoría creada exitosamente.',
            'data' => $category,
        ], 201);
    }

    /**
     * Actualizar una categoría existente.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return \Illuminate\Http\JsonResponse
     * @param Request $request
     * @param Category $category
     */
    public function update(Request $request, Category $category): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'slug' => ['nullable', 'string', 'max:120', 'unique:categories,slug,' . $category->id],
        ]);

        $validated['slug'] = $this->resolveSlug($validated['slug'] ?? null, $validated['name'], $category);

        $oldValues = $category->only(['name', 'slug']);
        $category->update($validated);

        AuditService::log(
            action: 'category.updated',
            modelType: Category::class,
            modelId: $category->id,
            oldValues: $oldValues,
            newValues: $category->only(['name', 'slug'])
        );

        return response()->json([
            'message' => 'Categoría actualizada exitosamente.',
            'data' => $category,
        ]);
    }

    /**
     * Eliminar una categoría.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return \Illuminate\Http\JsonResponse
     * @param Category $category
     */
    public function destroy(Category $category): JsonResponse
    {
        $oldValues = $category->only(['name', 'slug']);
        $categoryId = $category->id;
        $category->delete();

        AuditService::log(
            action: 'category.deleted',
            modelType: Category::class,
            modelId: $categoryId,
            oldValues: $oldValues
        );

        return response()->json([
            'message' => 'Categoría eliminada exitosamente.',
        ]);
    }

    /**
     * Generar el slug a partir del nombre cuando no se envía uno manual,
     * garantizando unicidad frente a otras categorías.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @param $slug
     */
    private function resolveSlug(?string $slug, string $name, ?Category $ignoring = null): string
    {
        $baseSlug = $slug ? Str::slug($slug) : Str::slug($name);
        $candidate = $baseSlug;
        $counter = 1;

        while (
            Category::where('slug', $candidate)
            ->when($ignoring, fn($q) => $q->where('id', '!=', $ignoring->id))
            ->exists()
        ) {
            $candidate = "{$baseSlug}-{$counter}";
            $counter++;
        }

        return $candidate;
    }
}
