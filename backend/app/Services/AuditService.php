<?php

namespace App\Services;

use App\Models\AuditLog;
use Illuminate\Http\Request;

class AuditService
{
    /**
     * Campos sensibles que nunca deben persistirse en los logs de auditoría.
     */
    private const SENSITIVE_FIELDS = [
        'password',
        'password_confirmation',
        'token',
        'remember_token',
        'security_hash',
    ];

    /**
     * Registrar evento de auditoría general.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @param string $action Acción realizada (por ejemplo, 'user.created').
     * @param string $modelType Tipo de modelo afectado (por ejemplo, 'App\Models\User').
     * @param int|null $modelId ID del modelo afectado (si aplica).
     * @param array|null $oldValues Valores antiguos del modelo (si aplica).
     * @param array|null $newValues Valores nuevos del modelo (si aplica).
     * @param int|null $userId ID del usuario que realizó la acción (si aplica).
     * @return AuditLog Registro de auditoría creado.
     */
    public static function log(
        string $action,
        string $modelType,
        ?int $modelId = null,
        ?array $oldValues = null,
        ?array $newValues = null,
        ?int $userId = null
    ): AuditLog {
        $request = request();

        return AuditLog::create([
            'user_id' => $userId ?? auth()->id(),
            'action' => $action,
            'model_type' => $modelType,
            'model_id' => $modelId,
            'ip_address' => $request ? $request->ip() : null,
            'user_agent' => $request ? substr((string) $request->userAgent(), 0, 500) : null,
            'old_values' => self::sanitize($oldValues),
            'new_values' => self::sanitize($newValues),
            'created_at' => now(),
        ]);
    }

    /**
     * Registrar inicio de sesión exitoso.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @param int $userId ID del usuario que inició sesión.
     * @param string $email Correo electrónico del usuario que inició sesión.
     * @return AuditLog Registro de auditoría creado.
     */
    public static function logLoginSuccess(int $userId, string $email): AuditLog
    {
        return self::log(
            action: 'auth.login_success',
            modelType: 'App\Models\User',
            modelId: $userId,
            newValues: ['email' => $email],
            userId: $userId
        );
    }

    /**
     * Registrar intento de inicio de sesión fallido.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @param string $email Correo electrónico del usuario que intentó iniciar sesión.
     * @param string $reason Razón del fallo (por ejemplo, 'invalid_credentials').
     * @return AuditLog Registro de auditoría creado.
     */
    public static function logLoginFailed(string $email, string $reason = 'invalid_credentials'): AuditLog
    {
        return self::log(
            action: 'auth.login_failed',
            modelType: 'App\Models\User',
            modelId: null,
            newValues: [
                'attempted_email' => $email,
                'reason' => $reason,
            ],
            userId: null
        );
    }

    /**
     * Registrar cierre de sesión.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @param int $userId ID del usuario que cerró sesión.
     * @return AuditLog Registro de auditoría creado.
     */
    public static function logLogout(int $userId): AuditLog
    {
        return self::log(
            action: 'auth.logout',
            modelType: 'App\Models\User',
            modelId: $userId,
            userId: $userId
        );
    }

    /**
     * Sanitizar arreglos para eliminar campos sensibles.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @param array|null $data Arreglo a sanitizar.
     * @return array|null Arreglo sanitizado.
     */
    public static function sanitize(?array $data): ?array
    {
        if ($data === null) {
            return null;
        }

        foreach ($data as $key => $value) {
            if (in_array(strtolower((string) $key), self::SENSITIVE_FIELDS, true)) {
                $data[$key] = '********';
            } elseif (is_array($value)) {
                $data[$key] = self::sanitize($value);
            }
        }

        return $data;
    }
}
