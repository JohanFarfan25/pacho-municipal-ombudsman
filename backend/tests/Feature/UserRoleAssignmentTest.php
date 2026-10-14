<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class UserRoleAssignmentTest extends TestCase
{
    use RefreshDatabase;

    protected User $admin;
    protected string $adminToken;

    protected function setUp(): void
    {
        parent::setUp();

        $this->admin = User::create([
            'name' => 'Admin Multirol',
            'email' => 'admin-multirol@test.gov.co',
            'password' => Hash::make('Password123*'),
            'is_active' => true,
        ]);
        $this->admin->assignRole('Administrador');
        $this->adminToken = $this->admin->createToken('admin-token')->plainTextToken;
    }

    /**
     * Test de integración para la asignación de roles a usuarios mediante la API.
     * Verifica que un usuario administrador pueda crear usuarios con múltiples roles,
     * que no se puedan crear usuarios sin roles, y que no se puedan asignar roles
     * desconocidos. También prueba la actualización de roles de un usuario existente
     * y asegura que los cambios se reflejen correctamente en la base de datos.
     * @test
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return void
     */
    public function test_admin_can_create_user_with_multiple_roles(): void
    {
        Role::create(['name' => 'Auditor', 'guard_name' => 'web']);

        $response = $this->withHeader('Authorization', 'Bearer ' . $this->adminToken)
            ->postJson('/api/admin/users', [
                'name' => 'Funcionario Multirol',
                'email' => 'multirol@test.gov.co',
                'password' => 'PasswordSeguro123*',
                'roles' => ['Editor', 'Auditor'],
            ]);

        $response->assertStatus(201);

        $user = User::where('email', 'multirol@test.gov.co')->first();
        $this->assertTrue($user->hasRole('Editor'));
        $this->assertTrue($user->hasRole('Auditor'));
        $this->assertCount(2, $user->getRoleNames());
    }

    /**
     * Test para verificar que no se pueda crear un usuario sin roles.
     * @test
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return void
     */
    public function test_cannot_create_user_without_any_role(): void
    {
        $response = $this->withHeader('Authorization', 'Bearer ' . $this->adminToken)
            ->postJson('/api/admin/users', [
                'name' => 'Sin Rol',
                'email' => 'sinrol@test.gov.co',
                'password' => 'PasswordSeguro123*',
                'roles' => [],
            ]);

        $response->assertStatus(422)->assertJsonValidationErrors(['roles']);
    }

    /**
     * Test para verificar que no se pueda asignar un rol desconocido.
     * @test
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return void
     */
    public function test_cannot_assign_unknown_role(): void
    {
        $response = $this->withHeader('Authorization', 'Bearer ' . $this->adminToken)
            ->postJson('/api/admin/users', [
                'name' => 'Rol Inexistente',
                'email' => 'rolinexistente@test.gov.co',
                'password' => 'PasswordSeguro123*',
                'roles' => ['Superadmin'],
            ]);

        $response->assertStatus(422)->assertJsonValidationErrors(['roles.0']);
    }

    /**
     * Test para verificar que un administrador pueda actualizar los roles de un usuario existente.
     * @test
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return void
     */
    public function test_admin_can_update_user_roles(): void
    {
        Role::create(['name' => 'Auditor', 'guard_name' => 'web']);

        $user = User::create([
            'name' => 'Usuario a Editar',
            'email' => 'editar-roles@test.gov.co',
            'password' => Hash::make('Password123*'),
            'is_active' => true,
        ]);
        $user->assignRole('Editor');

        $response = $this->withHeader('Authorization', 'Bearer ' . $this->adminToken)
            ->putJson("/api/admin/users/{$user->id}", [
                'roles' => ['Auditor'],
            ]);

        $response->assertStatus(200);

        $user->refresh();
        $this->assertFalse($user->hasRole('Editor'));
        $this->assertTrue($user->hasRole('Auditor'));

        $this->assertDatabaseHas('audit_logs', [
            'action' => 'user.updated',
            'model_id' => $user->id,
        ]);
    }

    /**
     * Test para verificar que actualizar otros campos no cambia los roles de un usuario.
     * @test
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return void
     */
    public function test_updating_other_fields_does_not_change_roles(): void
    {
        $user = User::create([
            'name' => 'Usuario Estable',
            'email' => 'estable@test.gov.co',
            'password' => Hash::make('Password123*'),
            'is_active' => true,
        ]);
        $user->assignRole('Editor');

        $response = $this->withHeader('Authorization', 'Bearer ' . $this->adminToken)
            ->putJson("/api/admin/users/{$user->id}", [
                'name' => 'Usuario Estable Renombrado',
            ]);

        $response->assertStatus(200);

        $user->refresh();
        $this->assertTrue($user->hasRole('Editor'));
        $this->assertEquals('Usuario Estable Renombrado', $user->name);
    }
}
