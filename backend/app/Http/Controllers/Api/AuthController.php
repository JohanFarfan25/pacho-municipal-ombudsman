<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Models\User;
use App\Services\AuditService;
use App\Support\PasswordRules;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class AuthController extends Controller
{
    /**
     * Iniciar sesión administrativa y generar token de acceso Sanctum.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @param \App\Http\Requests\Auth\LoginRequest $request
     * @return \Illuminate\Http\JsonResponse
     */
    public function login(LoginRequest $request): JsonResponse
    {
        $request->ensureIsNotRateLimited();

        $email = $request->input('email');
        $password = $request->input('password');

        $user = User::where('email', $email)->first();

        if (! $user || ! Hash::check($password, $user->password)) {
            $request->hitRateLimiter();
            AuditService::logLoginFailed($email, 'invalid_credentials');

            return response()->json([
                'message' => 'Credenciales de acceso inválidas.',
            ], 401);
        }

        if (! $user->is_active) {
            $request->hitRateLimiter();
            AuditService::logLoginFailed($email, 'account_inactive');

            return response()->json([
                'message' => 'La cuenta de usuario se encuentra desactivada.',
            ], 403);
        }

        $request->clearRateLimiter();

        // Generar token Sanctum
        $token = $user->createToken('admin-api-token')->plainTextToken;

        // Registrar auditoría
        AuditService::logLoginSuccess($user->id, $user->email);

        return response()->json([
            'message' => 'Inicio de sesión exitoso.',
            'token' => $token,
            'token_type' => 'Bearer',
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'is_active' => $user->is_active,
                'roles' => $user->getRoleNames(),
                'permissions' => $user->getAllPermissions()->pluck('name'),
            ],
        ]);
    }

    /**
     * Cerrar sesión y revocar el token actual.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @param \Illuminate\Http\Request $request
     * @return \Illuminate\Http\JsonResponse
     */
    public function logout(Request $request): JsonResponse
    {
        $user = $request->user();

        if ($user) {
            $user->currentAccessToken()?->delete();
            AuditService::logLogout($user->id);
        }

        return response()->json([
            'message' => 'Sesión cerrada correctamente.',
        ]);
    }

    /**
     * Permite al usuario autenticado cambiar únicamente su propia
     * contraseña (nunca la de otro usuario, para eso está la gestión de
     * funcionarios bajo el permiso users.manage). Exige la contraseña
     * actual y revoca las demás sesiones activas por seguridad, dejando
     * viva solo la sesión desde la que se hizo el cambio.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @param \Illuminate\Http\Request $request
     * @return \Illuminate\Http\JsonResponse
     */
    public function updatePassword(Request $request): JsonResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => ['required', 'string', 'confirmed', ...PasswordRules::default()],
        ]);

        if (! Hash::check($validated['current_password'], $user->password)) {
            return response()->json([
                'message' => 'La contraseña actual no es correcta.',
                'errors' => ['current_password' => ['La contraseña actual no es correcta.']],
            ], 422);
        }

        $user->password = Hash::make($validated['password']);
        $user->save();

        $currentTokenId = $user->currentAccessToken()?->id;
        $user->tokens()->when($currentTokenId, fn ($q) => $q->where('id', '!=', $currentTokenId))->delete();

        AuditService::log(
            action: 'user.password_changed',
            modelType: User::class,
            modelId: $user->id,
        );

        return response()->json([
            'message' => 'Contraseña actualizada exitosamente.',
        ]);
    }

    /**
     * Obtener los datos del usuario autenticado, roles y permisos actuales.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @param \Illuminate\Http\Request $request
     * @return \Illuminate\Http\JsonResponse
     */
    public function me(Request $request): JsonResponse
    {
        $user = $request->user();

        return response()->json([
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'is_active' => $user->is_active,
                'roles' => $user->getRoleNames(),
                'permissions' => $user->getAllPermissions()->pluck('name'),
            ],
        ]);
    }
}