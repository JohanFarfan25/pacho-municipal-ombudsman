<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Cms\StoreDocumentRequest;
use App\Models\Document;
use App\Services\AuditService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class DocumentController extends Controller
{
    /**
     * Catálogo público de documentos y normatividad para la ciudadanía.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return \Illuminate\Http\JsonResponse
     */
    public function indexPublic(Request $request): JsonResponse
    {
        $query = Document::query();

        // Por defecto en el portal público se ocultan los derogados salvo que se filtre específicamente;
        // «todas» devuelve el repositorio completo (lo usa la sección «Repositorio de documentos»).
        $validity = $request->input('validity');
        if ($validity !== 'todas') {
            $request->filled('validity')
                ? $query->where('validity', $validity)
                : $query->where('validity', '!=', 'derogada');
        }

        if ($request->filled('norm_type')) {
            $query->where('norm_type', $request->input('norm_type'));
        }

        if ($request->filled('year')) {
            $year = $request->input('year');
            $query->where(function ($q) use ($year) {
                $q->whereYear('expedition_date', $year)
                    ->orWhereYear('publication_date', $year);
            });
        }

        if ($request->filled('search')) {
            $search = $request->input('search');
            $query->where(function ($q) use ($search) {
                $q->where('title', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%");
            });
        }

        $documents = $query->orderByExpedition()
            ->paginate($request->integer('per_page', 15));

        return response()->json($documents);
    }

    /**
     * Listado administrativo de documentos institucionales.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return \Illuminate\Http\JsonResponse
     */
    public function index(Request $request): JsonResponse
    {
        $query = Document::query()->with(['uploader:id,name', 'page:id,title,slug']);

        if ($request->filled('validity')) {
            $query->where('validity', $request->input('validity'));
        }

        if ($request->filled('norm_type')) {
            $query->where('norm_type', $request->input('norm_type'));
        }

        if ($request->filled('search')) {
            $search = $request->input('search');
            $query->where(function ($q) use ($search) {
                $q->where('title', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%");
            });
        }

        $documents = $query->orderByExpedition()
            ->paginate($request->integer('per_page', 20));

        return response()->json($documents);
    }

    /**
     * Subir y registrar nuevo documento oficial / normativo.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return \Illuminate\Http\JsonResponse
     */
    public function store(StoreDocumentRequest $request): JsonResponse
    {
        $file = $request->file('file');
        $extension = $file->getClientOriginalExtension();
        $safeName = Str::slug(pathinfo($request->input('title'), PATHINFO_FILENAME)) . '-' . uniqid() . '.' . $extension;

        $path = $file->storeAs('documents', $safeName, 'public');

        $document = Document::create([
            'title' => $request->input('title'),
            'description' => $request->input('description'),
            'file_path' => $path,
            'file_format' => strtolower($extension),
            'file_size' => $file->getSize(),
            'norm_type' => $request->input('norm_type'),
            'expedition_date' => $request->input('expedition_date'),
            'publication_date' => $request->input('publication_date') ?? now(),
            'validity' => $request->input('validity') ?? 'vigente',
            'uploaded_by' => auth()->id(),
            'page_id' => $request->input('page_id'),
        ]);

        AuditService::log(
            action: 'document.uploaded',
            modelType: Document::class,
            modelId: $document->id,
            newValues: [
                'title' => $document->title,
                'norm_type' => $document->norm_type,
                'validity' => $document->validity,
                'file_path' => $path,
            ]
        );

        return response()->json([
            'message' => 'Documento oficial subido y registrado exitosamente.',
            'data' => $document,
        ], 201);
    }

    /**
     * Consultar detalle de un documento.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return \Illuminate\Http\JsonResponse
     */
    public function show(Document $document): JsonResponse
    {
        $document->load('uploader:id,name');

        return response()->json(['data' => $document]);
    }

    /**
     * Actualizar metadatos o reemplazar archivo de un documento.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return \Illuminate\Http\JsonResponse
     */
    public function update(Request $request, Document $document): JsonResponse
    {
        $validated = $request->validate([
            'title' => ['sometimes', 'required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'file' => ['nullable', 'file', 'mimes:pdf,doc,docx,xls,xlsx', 'max:102400'],
            'norm_type' => ['nullable', 'string', 'max:100'],
            'expedition_date' => ['nullable', 'date'],
            'publication_date' => ['nullable', 'date'],
            'validity' => ['nullable', 'in:vigente,derogada,modificada'],
            'page_id' => ['nullable', 'exists:pages,id'],
        ], [
            'file.uploaded' => 'El servidor rechazó el archivo: supera el tamaño máximo de subida configurado en PHP (upload_max_filesize / post_max_size).',
            'file.mimes' => 'El formato debe ser PDF, DOC, DOCX, XLS o XLSX.',
            'file.max' => 'El archivo no debe superar los 100 MB.',
        ]);

        $oldValues = $document->only(['title', 'norm_type', 'validity', 'file_path']);

        if ($request->hasFile('file')) {
            $file = $request->file('file');
            $extension = $file->getClientOriginalExtension();
            $safeName = Str::slug(pathinfo($validated['title'] ?? $document->title, PATHINFO_FILENAME)) . '-' . uniqid() . '.' . $extension;
            $path = $file->storeAs('documents', $safeName, 'public');

            $validated['file_path'] = $path;
            $validated['file_format'] = strtolower($extension);
            $validated['file_size'] = $file->getSize();
        }

        $document->update($validated);

        AuditService::log(
            action: 'document.updated',
            modelType: Document::class,
            modelId: $document->id,
            oldValues: $oldValues,
            newValues: $document->only(['title', 'norm_type', 'validity', 'file_path'])
        );

        return response()->json([
            'message' => 'Documento oficial actualizado exitosamente.',
            'data' => $document,
        ]);
    }

    /**
     * Borrado lógico de un documento oficial (SoftDeletes).
     * @return \Illuminate\Http\JsonResponse
     */
    public function destroy(Document $document): JsonResponse
    {
        $docId = $document->id;
        $title = $document->title;

        $document->delete();

        AuditService::log(
            action: 'document.deleted',
            modelType: Document::class,
            modelId: $docId,
            oldValues: ['title' => $title, 'norm_type' => $document->norm_type]
        );

        return response()->json([
            'message' => 'Documento eliminado lógicamente del sistema.',
        ]);
    }
}
