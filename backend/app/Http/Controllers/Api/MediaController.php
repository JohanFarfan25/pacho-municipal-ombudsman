<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Cms\StoreMediaRequest;
use App\Models\Media;
use App\Services\AuditService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class MediaController extends Controller
{
    /**
     * Listado administrativo de medios subidos.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return \Illuminate\Http\JsonResponse
     */
    public function index(Request $request): JsonResponse
    {
        $query = Media::query()->with('uploader:id,name');

        if ($request->filled('search')) {
            $search = $request->input('search');
            $query->where(function ($q) use ($search) {
                $q->where('original_name', 'like', "%{$search}%")
                    ->orWhere('alt_text', 'like', "%{$search}%");
            });
        }

        $media = $query->orderBy('created_at', 'desc')
            ->paginate($request->integer('per_page', 24));

        return response()->json($media);
    }

    /**
     * Subir nuevo medio visual garantizando texto alternativo accesible (WCAG 2.1 AA).
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return \Illuminate\Http\JsonResponse
     */
    public function store(StoreMediaRequest $request): JsonResponse
    {
        $file = $request->file('file');
        $extension = $file->getClientOriginalExtension();
        $originalName = $file->getClientOriginalName();
        $safeName = Str::slug(pathinfo($originalName, PATHINFO_FILENAME)) . '-' . uniqid() . '.' . $extension;

        $path = $file->storeAs('media', $safeName, 'public');

        $media = Media::create([
            'filename' => $safeName,
            'original_name' => $originalName,
            'disk_path' => $path,
            'mime_type' => $file->getMimeType(),
            'file_size' => $file->getSize(),
            'alt_text' => $request->input('alt_text'),
            'uploaded_by' => auth()->id(),
        ]);

        AuditService::log(
            action: 'media.uploaded',
            modelType: Media::class,
            modelId: $media->id,
            newValues: [
                'original_name' => $originalName,
                'disk_path' => $path,
                'alt_text' => $media->alt_text,
            ]
        );

        return response()->json([
            'message' => 'Medio visual subido exitosamente.',
            'data' => $media,
        ], 201);
    }

    /**
     * Actualizar texto alternativo o metadatos de un medio.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return \Illuminate\Http\JsonResponse
     */
    public function update(Request $request, Media $medium): JsonResponse
    {
        $validated = $request->validate([
            'alt_text' => ['required', 'string', 'max:255'],
        ]);

        $oldValues = ['alt_text' => $medium->alt_text];
        $medium->update($validated);

        AuditService::log(
            action: 'media.updated',
            modelType: Media::class,
            modelId: $medium->id,
            oldValues: $oldValues,
            newValues: ['alt_text' => $medium->alt_text]
        );

        return response()->json([
            'message' => 'Texto alternativo actualizado exitosamente.',
            'data' => $medium,
        ]);
    }

    /**
     * Borrado lógico de un medio (SoftDeletes).
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return \Illuminate\Http\JsonResponse
     */
    public function destroy(Media $medium): JsonResponse
    {
        $mediaId = $medium->id;
        $medium->delete();

        AuditService::log(
            action: 'media.deleted',
            modelType: Media::class,
            modelId: $mediaId,
            oldValues: ['original_name' => $medium->original_name, 'disk_path' => $medium->disk_path]
        );

        return response()->json([
            'message' => 'Medio visual eliminado lógicamente del sistema.',
        ]);
    }
}
