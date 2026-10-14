<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Rbac\StoreRoleRequest;
use App\Http\Requests\Rbac\UpdateRoleRequest;
use App\Models\User;
use App\Services\AuditService;
use App\Support\AdminRole;
use Illuminate\Http\JsonResponse;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;

class RoleController extends Controller
{
    /**
     * Devuelve una lista de roles con sus permisos y la cantidad de usuarios asignados a cada rol.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return JsonResponse
     */
    public function index(): JsonResponse
    {
        $roles = Role::with('permissions')->get()->map(function ($role) {
            return [
                'id' => $role->id,
                'name' => $role->name,
                'permissions' => $role->permissions->pluck('name'),
                'users_count' => User::role($role->name)->count(),
                'is_protected' => AdminRole::isProtected($role),
            ];
        });

        return response()->json(['data' => $roles]);
    }

    /**
     * Devuelve una lista de todos los permisos disponibles en el sistema.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return JsonResponse
     */
    public function permissions(): JsonResponse
    {
        $permissions = Permission::all()->pluck('name');
        return response()->json(['data' => $permissions]);
    }

    /**
     * Crea un nuevo rol con los permisos especificados.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return JsonResponse
     */
    public function store(StoreRoleRequest $request): JsonResponse
    {
        $validated = $request->validated();

        // guard_name se fija explícitamente en "web" (el guard bajo el cual se sembraron
        // todos los permisos). Dentro de una petición autenticada, el middleware
        // auth:sanctum llama a Auth::shouldUse('sanctum'), que sobrescribe en caliente
        // config('auth.defaults.guard') a "sanctum" — por eso no se puede leer ese config
        // aquí, o Role::create() heredaría el guard equivocado y syncPermissions() fallaría.
        $role = Role::create([
            'name' => $validated['name'],
            'guard_name' => 'web',
        ]);
        $role->syncPermissions($validated['permissions'] ?? []);

        AuditService::log(
            action: 'role.created',
            modelType: Role::class,
            modelId: $role->id,
            newValues: ['name' => $role->name, 'permissions' => $validated['permissions'] ?? []]
        );

        return response()->json([
            'message' => 'Rol creado exitosamente.',
            'data' => [
                'id' => $role->id,
                'name' => $role->name,
                'permissions' => $role->permissions->pluck('name'),
            ],
        ], 201);
    }

    /**
     * Actualizar el nombre y/o los permisos asignados a un rol existente.
     *  @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return JsonResponse
     */
    public function update(UpdateRoleRequest $request, Role $role): JsonResponse
    {
        $validated = $request->validated();

        // El rol Administrador conserva siempre su nombre y todos los permisos
        // del catálogo: vaciarlo dejaría el sistema sin quien administre
        // usuarios, roles y auditoría.
        if (AdminRole::isProtected($role)) {
            if (isset($validated['name']) && $validated['name'] !== $role->name) {
                return response()->json([
                    'message' => 'El rol Administrador está protegido y no puede renombrarse.',
                    'errors' => ['name' => ['El rol Administrador está protegido y no puede renombrarse.']],
                ], 422);
            }

            if (isset($validated['permissions'])) {
                $missing = Permission::pluck('name')->diff($validated['permissions']);
                if ($missing->isNotEmpty()) {
                    return response()->json([
                        'message' => 'El rol Administrador está protegido y debe conservar todos los permisos.',
                        'errors' => ['permissions' => ['El rol Administrador está protegido y debe conservar todos los permisos.']],
                    ], 422);
                }
            }
        }

        $oldValues = ['name' => $role->name, 'permissions' => $role->permissions->pluck('name')->toArray()];

        if (isset($validated['name'])) {
            $role->update(['name' => $validated['name']]);
        }

        if (isset($validated['permissions'])) {
            $role->syncPermissions($validated['permissions']);
        }

        AuditService::log(
            action: 'role.updated',
            modelType: Role::class,
            modelId: $role->id,
            oldValues: $oldValues,
            newValues: ['name' => $role->name, 'permissions' => $role->permissions->pluck('name')->toArray()]
        );

        return response()->json([
            'message' => 'Rol actualizado exitosamente.',
            'data' => [
                'id' => $role->id,
                'name' => $role->name,
                'permissions' => $role->permissions->pluck('name'),
            ],
        ]);
    }

    /**
     * Eliminar un rol institucional, siempre que no tenga usuarios asignados actualmente.
     *  @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return JsonResponse
     */
    public function destroy(Role $role): JsonResponse
    {
        if (AdminRole::isProtected($role)) {
            return response()->json([
                'message' => 'El rol Administrador está protegido y no puede eliminarse.',
            ], 422);
        }

        if (User::role($role->name)->exists()) {
            return response()->json([
                'message' => 'No es posible eliminar un rol que tiene usuarios asignados. Reasigna esos usuarios a otro rol primero.',
            ], 422);
        }

        $roleId = $role->id;
        $roleName = $role->name;
        $role->delete();

        AuditService::log(
            action: 'role.deleted',
            modelType: Role::class,
            modelId: $roleId,
            oldValues: ['name' => $roleName]
        );

        return response()->json([
            'message' => 'Rol eliminado exitosamente.',
        ]);
    }
}
