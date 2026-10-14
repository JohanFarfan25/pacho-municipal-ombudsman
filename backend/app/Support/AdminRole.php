<?php

namespace App\Support;

use App\Models\User;
use Spatie\Permission\Models\Role;

/**
 * Protección del rol Administrador: es el único que garantiza acceso a
 * usuarios, roles y auditoría, así que conserva siempre todos los permisos,
 * no se renombra ni se elimina, y el sistema nunca puede quedarse sin al
 * menos un administrador activo. Centralizado aquí porque lo consultan la
 * gestión de roles y la de usuarios.
 */
class AdminRole
{
    public const NAME = 'Administrador';

    public static function isProtected(Role $role): bool
    {
        return $role->name === self::NAME;
    }

    /**
     * Cantidad de usuarios activos (no eliminados) con rol Administrador,
     * excluyendo opcionalmente a uno (el que se está modificando).
     */
    public static function activeAdminsCount(?int $exceptUserId = null): int
    {
        return User::role(self::NAME)
            ->where('is_active', true)
            ->when($exceptUserId, fn ($q) => $q->where('id', '!=', $exceptUserId))
            ->count();
    }
}