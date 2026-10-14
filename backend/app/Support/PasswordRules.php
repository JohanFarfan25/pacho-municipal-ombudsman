<?php

namespace App\Support;

use Illuminate\Validation\Rules\Password;

/**
 * Política institucional de contraseñas administrativas: mínimo 8
 * caracteres, con letras, números y al menos una mayúscula. Centralizada
 * aquí porque se aplica en tres lugares (alta de usuario, edición por un
 * administrador y cambio de la propia contraseña) que deben exigir
 * exactamente lo mismo.
 */
class PasswordRules
{
    public static function default(): array
    {
        return [Password::min(8)->letters()->mixedCase()->numbers()];
    }
}