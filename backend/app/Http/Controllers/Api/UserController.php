<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\AuditService;
use App\Support\AdminRole;
use App\Support\PasswordRules;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Spatie\Permission\Models\Role;

class UserController extends Controller
{

    /**
     * Listar todos los usuarios con sus roles y estado de activación.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return \Illuminate\Http\JsonResponse
     */
    public function index(): JsonResponse
    {
        $users = User::with('roles')->orderBy('name')->get()->map(function ($user) {
            return [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'is_active' => $user->is_active,
                'roles' => $user->getRoleNames(),
                'created_at' => $user->created_at,
            ];
        });

        return response()->json(['data' => $users]);
    }

    /**
     * Crear un nuevo usuario con roles asignados.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @param \Illuminate\Http\Request $request
     * @return \Illuminate\Http\JsonResponse
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'email' => ['required', 'string', 'email', 'max:150', 'unique:users,email'],
            'password' => ['required', 'string', ...PasswordRules::default()],
            'roles' => ['required', 'array', 'min:1'],
            'roles.*' => ['string', 'exists:roles,name'],
            'is_active' => ['boolean'],
        ]);

        $user = User::create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'password' => Hash::make($validated['password']),
            'is_active' => $validated['is_active'] ?? true,
        ]);

        $user->assignRole($validated['roles']);

        AuditService::log(
            action: 'user.created',
            modelType: User::class,
            modelId: $user->id,
            newValues: [
                'name' => $user->name,
                'email' => $user->email,
                'roles' => $validated['roles'],
            ]
        );

        return response()->json([
            'message' => 'Usuario creado exitosamente.',
            'data' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'is_active' => $user->is_active,
                'roles' => $user->getRoleNames(),
            ],
        ], 201);
    }

    /**
     * Mostrar los detalles de un usuario específico.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @param \App\Models\User $user
     * @return \Illuminate\Http\JsonResponse
     */
    public function show(User $user): JsonResponse
    {
        return response()->json([
            'data' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'is_active' => $user->is_active,
                'roles' => $user->getRoleNames(),
                'permissions' => $user->getAllPermissions()->pluck('name'),
                'created_at' => $user->created_at,
            ],
        ]);
    }

    /**
     * Actualizar los detalles de un usuario específico.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @param \Illuminate\Http\Request $request
     * @param \App\Models\User $user
     * @return \Illuminate\Http\JsonResponse
     */
    public function update(Request $request, User $user): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:150'],
            'email' => ['sometimes', 'required', 'string', 'email', 'max:150', Rule::unique('users')->ignore($user->id)],
            'password' => ['nullable', 'string', ...PasswordRules::default()],
            'roles' => ['sometimes', 'array', 'min:1'],
            'roles.*' => ['string', 'exists:roles,name'],
            'is_active' => ['boolean'],
        ]);

        if (isset($validated['is_active']) && ! $validated['is_active'] && $request->user()->id === $user->id) {
            return response()->json([
                'message' => 'No es posible desactivar la propia cuenta de usuario en sesión.',
                'errors' => ['is_active' => ['No es posible desactivar la propia cuenta de usuario en sesión.']],
            ], 422);
        }

        // Protección del rol Administrador: nadie se lo quita a sí mismo y el
        // sistema nunca queda sin al menos un administrador activo.
        $isAdmin = $user->hasRole(AdminRole::NAME);
        $keepsAdmin = isset($validated['roles']) ? in_array(AdminRole::NAME, $validated['roles'], true) : $isAdmin;
        $staysActive = $validated['is_active'] ?? $user->is_active;

        if ($isAdmin && ! $keepsAdmin && $request->user()->id === $user->id) {
            return response()->json([
                'message' => 'No es posible quitarse a sí mismo el rol Administrador.',
                'errors' => ['roles' => ['No es posible quitarse a sí mismo el rol Administrador.']],
            ], 422);
        }

        if ($isAdmin && $user->is_active && (! $keepsAdmin || ! $staysActive) && AdminRole::activeAdminsCount($user->id) === 0) {
            $field = $keepsAdmin ? 'is_active' : 'roles';

            return response()->json([
                'message' => 'Debe existir al menos un usuario activo con rol Administrador.',
                'errors' => [$field => ['Debe existir al menos un usuario activo con rol Administrador.']],
            ], 422);
        }

        $oldValues = [
            'name' => $user->name,
            'email' => $user->email,
            'is_active' => $user->is_active,
            'roles' => $user->getRoleNames()->toArray(),
        ];

        if (isset($validated['name'])) {
            $user->name = $validated['name'];
        }

        if (isset($validated['email'])) {
            $user->email = $validated['email'];
        }

        if (!empty($validated['password'])) {
            $user->password = Hash::make($validated['password']);
        }

        if (isset($validated['is_active'])) {
            $user->is_active = $validated['is_active'];
        }

        $user->save();

        // Una cuenta desactivada pierde de inmediato el acceso: el login ya la
        // rechaza, pero los tokens emitidos antes seguirían siendo válidos.
        if ($oldValues['is_active'] && ! $user->is_active) {
            $user->tokens()->delete();
        }

        if (isset($validated['roles'])) {
            $user->syncRoles($validated['roles']);
        }

        AuditService::log(
            action: 'user.updated',
            modelType: User::class,
            modelId: $user->id,
            oldValues: $oldValues,
            newValues: [
                'name' => $user->name,
                'email' => $user->email,
                'is_active' => $user->is_active,
                'roles' => $user->getRoleNames()->toArray(),
            ]
        );

        return response()->json([
            'message' => 'Usuario actualizado exitosamente.',
            'data' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'is_active' => $user->is_active,
                'roles' => $user->getRoleNames(),
            ],
        ]);
    }

    /**
     * Eliminar un usuario específico (eliminación lógica).
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @param \Illuminate\Http\Request $request
     * @param \App\Models\User $user
     * @return \Illuminate\Http\JsonResponse
     */
    public function destroy(Request $request, User $user): JsonResponse
    {
        if ($request->user()->id === $user->id) {
            return response()->json([
                'message' => 'No es posible eliminar la propia cuenta de usuario en sesión.',
            ], 422);
        }

        if ($user->is_active && $user->hasRole(AdminRole::NAME) && AdminRole::activeAdminsCount($user->id) === 0) {
            return response()->json([
                'message' => 'Debe existir al menos un usuario activo con rol Administrador.',
            ], 422);
        }

        $user->delete();

        AuditService::log(
            action: 'user.deleted',
            modelType: User::class,
            modelId: $user->id,
            oldValues: ['name' => $user->name, 'email' => $user->email]
        );

        return response()->json([
            'message' => 'Usuario eliminado lógicamente del sistema.',
        ]);
    }
}
