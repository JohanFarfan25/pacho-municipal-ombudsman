<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\InstitutionalSetting;
use App\Services\AuditService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/**
 * Configuración institucional (datos de la entidad, contacto, redes
 * sociales) que el portal público pinta en el pie de página — ver
 * Footer.tsx. Los registros base los crea la migración
 * create_institutional_settings_and_audit_tables; aquí solo se editan.
 */
class InstitutionalSettingController extends Controller
{
    /**
     * Retorna la configuración Institucional
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return \Illuminate\Http\JsonResponse
     */
    public function index(): JsonResponse
    {
        $settings = InstitutionalSetting::query()->orderBy('key')->get(['key', 'value']);

        return response()->json(['data' => $settings]);
    }

    /**
     * Actualiza la configuración Institucional
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @param \Illuminate\Http\Request $request
     * @return \Illuminate\Http\JsonResponse
     */
    public function update(Request $request): JsonResponse
    {
        $request->validate([
            'settings' => ['required', 'array', 'min:1'],
        ]);

        $input = $request->input('settings');
        $existing = InstitutionalSetting::query()->pluck('value', 'key');

        $unknown = array_diff(array_keys($input), $existing->keys()->all());
        if ($unknown !== []) {
            throw ValidationException::withMessages([
                'settings' => 'Claves de configuración no reconocidas: ' . implode(', ', $unknown) . '.',
            ]);
        }

        $rules = [];
        foreach (array_keys($input) as $key) {
            $rules["settings.$key"] = match (true) {
                in_array($key, InstitutionalSetting::URL_KEYS, true) => ['nullable', 'string', 'max:255', 'url:http,https'],
                in_array($key, InstitutionalSetting::EMAIL_KEYS, true) => ['nullable', 'string', 'max:255', 'email'],
                default => ['nullable', 'string', 'max:2000'],
            };
        }
        $validated = $request->validate($rules)['settings'];

        $oldValues = [];
        $newValues = [];
        foreach ($validated as $key => $value) {
            $value = $value === null || trim($value) === '' ? null : trim($value);
            if ($existing[$key] === $value) {
                continue;
            }
            InstitutionalSetting::where('key', $key)->update(['value' => $value]);
            $oldValues[$key] = $existing[$key];
            $newValues[$key] = $value;
        }

        if ($newValues !== []) {
            AuditService::log(
                action: 'institutional_settings.updated',
                modelType: InstitutionalSetting::class,
                oldValues: $oldValues,
                newValues: $newValues
            );
        }

        return response()->json([
            'message' => 'Configuración institucional actualizada exitosamente.',
            'data' => InstitutionalSetting::query()->orderBy('key')->get(['key', 'value']),
        ]);
    }

    /**
     * Solo las claves públicas, como objeto clave => valor.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return \Illuminate\Http\JsonResponse
     */
    public function publicIndex(): JsonResponse
    {
        $settings = InstitutionalSetting::query()
            ->whereIn('key', InstitutionalSetting::PUBLIC_KEYS)
            ->pluck('value', 'key');

        return response()->json(['data' => $settings]);
    }
}
