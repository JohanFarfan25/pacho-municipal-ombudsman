<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Cms\StoreNotificationRequest;
use App\Models\Notification;
use App\Services\AuditService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    /**
     * Listado administrativo de notificaciones configuradas.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return \Illuminate\Http\JsonResponse
     * @param Request $request
     */
    public function index(Request $request): JsonResponse
    {
        $notifications = Notification::query()
            ->orderByDesc('created_at')
            ->paginate($request->integer('per_page', 20));

        return response()->json($notifications);
    }

    /**
     * Crear una notificación configurable para el portal público.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return \Illuminate\Http\JsonResponse
     * @param Request $request
     */
    public function store(StoreNotificationRequest $request): JsonResponse
    {
        $notification = Notification::create([
            ...$request->validated(),
            'created_by' => auth()->id(),
        ]);

        AuditService::log(
            action: 'notification.created',
            modelType: Notification::class,
            modelId: $notification->id,
            newValues: $notification->only(['title', 'type', 'is_active', 'target_path'])
        );

        return response()->json([
            'message' => 'Notificación creada exitosamente.',
            'data' => $notification,
        ], 201);
    }

    /**
     * Actualizar una notificación (contenido, vigencia o estado encendido/apagado).
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return \Illuminate\Http\JsonResponse
     * @param Request $request
     * @param Notification $notification
     */
    public function update(Request $request, Notification $notification): JsonResponse
    {
        $validated = $request->validate([
            'title' => ['nullable', 'string', 'max:150'],
            'message' => ['sometimes', 'required', 'string'],
            'type' => ['sometimes', 'in:info,alert,error'],
            'size' => ['sometimes', 'in:small,medium,large'],
            'image_url' => ['nullable', 'string', 'max:255'],
            'target_path' => ['nullable', 'string', 'max:255'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date', 'after_or_equal:starts_at'],
            'is_active' => ['boolean'],
        ]);

        $oldValues = $notification->only(['title', 'type', 'is_active', 'target_path']);
        $notification->update($validated);

        AuditService::log(
            action: 'notification.updated',
            modelType: Notification::class,
            modelId: $notification->id,
            oldValues: $oldValues,
            newValues: $notification->only(['title', 'type', 'is_active', 'target_path'])
        );

        return response()->json([
            'message' => 'Notificación actualizada exitosamente.',
            'data' => $notification,
        ]);
    }

    /**
     * Borrado lógico de una notificación.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return \Illuminate\Http\JsonResponse
     * @param Notification $notification
     */
    public function destroy(Notification $notification): JsonResponse
    {
        $id = $notification->id;
        $title = $notification->title;

        $notification->delete();

        AuditService::log(
            action: 'notification.deleted',
            modelType: Notification::class,
            modelId: $id,
            oldValues: ['title' => $title]
        );

        return response()->json([
            'message' => 'Notificación eliminada lógicamente del sistema.',
        ]);
    }

    /**
     * Notificaciones activas para el portal público, filtradas por vigencia
     * y por la ruta actual (o globales, sin target_path). Las de la ruta
     * específica salen primero para que se muestren antes que una global.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return \Illuminate\Http\JsonResponse
     * @param Request $request
     */
    public function active(Request $request): JsonResponse
    {
        $path = $request->query('path');
        // La vigencia (starts_at/ends_at) se expresa en días de calendario de
        // Colombia, no de UTC: a las 19:00 hora local UTC ya es "mañana".
        $today = now(config('app.local_timezone'))->toDateString();

        $notifications = Notification::query()
            ->where('is_active', true)
            ->where(function ($q) use ($today) {
                $q->whereNull('starts_at')->orWhere('starts_at', '<=', $today);
            })
            ->where(function ($q) use ($today) {
                $q->whereNull('ends_at')->orWhere('ends_at', '>=', $today);
            })
            ->where(function ($q) use ($path) {
                $q->whereNull('target_path');
                if ($path) {
                    $q->orWhere('target_path', $path);
                }
            })
            ->orderByRaw('target_path IS NULL ASC')
            ->orderByDesc('created_at')
            ->get();

        return response()->json(['data' => $notifications]);
    }
}
