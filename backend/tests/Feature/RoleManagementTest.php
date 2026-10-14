<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class RoleManagementTest extends TestCase
{
    use RefreshDatabase;

    protected User $admin;
    protected string $adminToken;
    protected User $editor;
    protected string $editorToken;

    protected function setUp(): void
    {
        parent::setUp();

        $this->admin = User::create([
            'name' => 'Admin RBAC',
            'email' => 'admin-rbac@test.gov.co',
            'password' => Hash::make('Password123*'),
            'is_active' => true,
        ]);
        $this->admin->assignRole('Administrador');
        $this->adminToken = $this->admin->createToken('admin-token')->plainTextToken;

        $this->editor = User::create([
            'name' => 'Editor RBAC',
            'email' => 'editor-rbac@test.gov.co',
            'password' => Hash::make('Password123*'),
            'is_active' => true,
        ]);
        $this->editor->assignRole('Editor');
        $this->editorToken = $this->editor->createToken('editor-token')->plainTextToken;
    }

    /**
     * Test para verificar que un usuario con rol de editor no pueda gestionar roles.
     * @test
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return void
     */
    public function test_editor_cannot_manage_roles(): void
    {
        $response = $this->withHeader('Authorization', 'Bearer ' . $this->editorToken)
            ->postJson('/api/admin/roles', ['name' => 'Auditor', 'permissions' => ['audit.view']]);

        $response->assertStatus(403);
    }

    /**
     * Test para verificar que un administrador pueda crear un rol con permisos específicos.
     * @test
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return void
     */
    public function test_admin_can_create_role_with_permissions(): void
    {
        $response = $this->withHeader('Authorization', 'Bearer ' . $this->adminToken)
            ->postJson('/api/admin/roles', [
                'name' => 'Auditor',
                'permissions' => ['audit.view', 'pqrsd.view'],
            ]);

        $response->assertStatus(201)
            ->assertJson([
                'data' => ['name' => 'Auditor'],
            ]);

        $this->assertDatabaseHas('roles', ['name' => 'Auditor']);

        $role = Role::where('name', 'Auditor')->first();
        $this->assertTrue($role->hasPermissionTo('audit.view'));
        $this->assertTrue($role->hasPermissionTo('pqrsd.view'));
        $this->assertFalse($role->hasPermissionTo('users.manage'));

        $this->assertDatabaseHas('audit_logs', ['action' => 'role.created']);
    }

    /**
     * Test para verificar que no se pueda crear un rol con un nombre duplicado.
     * @test
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return void
     */
    public function test_cannot_create_role_with_duplicate_name(): void
    {
        $response = $this->withHeader('Authorization', 'Bearer ' . $this->adminToken)
            ->postJson('/api/admin/roles', ['name' => 'Editor']);

        $response->assertStatus(422)->assertJsonValidationErrors(['name']);
    }

    /**
     * Test para verificar que no se pueda crear un rol con un permiso desconocido.
     * @test
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return void
     */
    public function test_cannot_create_role_with_unknown_permission(): void
    {
        $response = $this->withHeader('Authorization', 'Bearer ' . $this->adminToken)
            ->postJson('/api/admin/roles', [
                'name' => 'Rol Nuevo',
                'permissions' => ['permiso.inexistente'],
            ]);

        $response->assertStatus(422)->assertJsonValidationErrors(['permissions.0']);
    }

    /**
     * Test para verificar que un administrador pueda actualizar los permisos de un rol.
     * @test
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return void
     */
    public function test_admin_can_update_role_permissions(): void
    {
        $role = Role::create(['name' => 'Auditor']);
        $role->syncPermissions(['audit.view']);

        $response = $this->withHeader('Authorization', 'Bearer ' . $this->adminToken)
            ->putJson("/api/admin/roles/{$role->id}", [
                'permissions' => ['audit.view', 'pqrsd.view'],
            ]);

        $response->assertStatus(200);

        $role->refresh();
        $this->assertTrue($role->hasPermissionTo('pqrsd.view'));

        $this->assertDatabaseHas('audit_logs', ['action' => 'role.updated']);
    }

    /**
     * Test para verificar que un administrador pueda crear un rol con permisos específicos.
     * @test
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return void
     */
    public function test_admin_can_delete_role_without_users(): void
    {
        $role = Role::create(['name' => 'Rol Vacio']);

        $response = $this->withHeader('Authorization', 'Bearer ' . $this->adminToken)
            ->deleteJson("/api/admin/roles/{$role->id}");

        $response->assertStatus(200);
        $this->assertDatabaseMissing('roles', ['id' => $role->id]);
        $this->assertDatabaseHas('audit_logs', ['action' => 'role.deleted']);
    }

    /**
     * Test para verificar que no se pueda eliminar un rol que tiene usuarios asignados.
     * @test
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return void
     */
    public function test_cannot_delete_role_with_users_assigned(): void
    {
        $roleId = Role::where('name', 'Editor')->first()->id;

        $response = $this->withHeader('Authorization', 'Bearer ' . $this->adminToken)
            ->deleteJson("/api/admin/roles/{$roleId}");

        $response->assertStatus(422);
        $this->assertDatabaseHas('roles', ['id' => $roleId, 'name' => 'Editor']);
    }

    /**
     * Test para verificar que la lista de roles incluya el conteo de usuarios asignados a cada rol.
     * @test
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return void
     */
    public function test_roles_listing_includes_users_count(): void
    {
        $response = $this->withHeader('Authorization', 'Bearer ' . $this->adminToken)
            ->getJson('/api/admin/roles');

        $response->assertStatus(200);

        $editorRow = collect($response->json('data'))->firstWhere('name', 'Editor');
        $this->assertEquals(1, $editorRow['users_count']);
    }
}
