<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class RbacTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
    }

    /**
     * Test para verificar que un usuario con rol de Administrador puede acceder a la gestión de usuarios.
     * @test
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return void
     */
    public function test_admin_can_access_users_management(): void
    {
        $admin = User::create([
            'name' => 'Super Admin',
            'email' => 'admin@personeriapacho.gov.co',
            'password' => Hash::make('Password123*'),
            'is_active' => true,
        ]);
        $admin->assignRole('Administrador');

        $token = $admin->createToken('admin-test')->plainTextToken;

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/admin/users');

        $response->assertStatus(200)
            ->assertJsonStructure([
                'data' => [
                    '*' => ['id', 'name', 'email', 'is_active', 'roles', 'created_at'],
                ],
            ]);
    }

    /**
     * Test para verificar que un usuario con rol de Editor no puede acceder a la gestión de usuarios.
     * @test
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return void
     */
    public function test_editor_cannot_access_users_management(): void
    {
        $editor = User::create([
            'name' => 'Editor Contenidos',
            'email' => 'editor@personeriapacho.gov.co',
            'password' => Hash::make('Password123*'),
            'is_active' => true,
        ]);
        $editor->assignRole('Editor');

        $token = $editor->createToken('editor-test')->plainTextToken;

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/admin/users');

        // Spatie middleware devuelve 403 Forbidden
        $response->assertStatus(403);
    }

    /**
     * Test para verificar que un usuario con rol de Administrador 
     * puede crear un nuevo usuario con rol asignado y que se registre en la auditoría.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return void
     */
    public function test_admin_can_create_user_with_role_and_audit(): void
    {
        $admin = User::create([
            'name' => 'Super Admin',
            'email' => 'admin@personeriapacho.gov.co',
            'password' => Hash::make('Password123*'),
            'is_active' => true,
        ]);
        $admin->assignRole('Administrador');

        $token = $admin->createToken('admin-test')->plainTextToken;

        $payload = [
            'name' => 'Nuevo Redactor',
            'email' => 'redactor@personeriapacho.gov.co',
            'password' => 'PasswordSeguro123*',
            'roles' => ['Editor'],
            'is_active' => true,
        ];

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/admin/users', $payload);

        $response->assertStatus(201)
            ->assertJson([
                'message' => 'Usuario creado exitosamente.',
                'data' => [
                    'name' => 'Nuevo Redactor',
                    'email' => 'redactor@personeriapacho.gov.co',
                ],
            ]);

        $createdUser = User::where('email', 'redactor@personeriapacho.gov.co')->first();
        $this->assertNotNull($createdUser);
        $this->assertTrue($createdUser->hasRole('Editor'));

        // Verificar registro de auditoría
        $this->assertDatabaseHas('audit_logs', [
            'action' => 'user.created',
            'model_id' => $createdUser->id,
        ]);
    }

    /**
     *  Test para verificar que un usuario con rol de Administrador no pueda eliminar su propia cuenta.
     * @test
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return void
     */
    public function test_admin_cannot_delete_themselves(): void
    {
        $admin = User::create([
            'name' => 'Super Admin',
            'email' => 'admin@personeriapacho.gov.co',
            'password' => Hash::make('Password123*'),
            'is_active' => true,
        ]);
        $admin->assignRole('Administrador');

        $token = $admin->createToken('admin-test')->plainTextToken;

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->deleteJson('/api/admin/users/' . $admin->id);

        $response->assertStatus(422)
            ->assertJson([
                'message' => 'No es posible eliminar la propia cuenta de usuario en sesión.',
            ]);

        // Verificar que sigue existiendo
        $this->assertNull($admin->fresh()->deleted_at);
    }

    /**
     * Test para verificar que un usuario con rol de Administrador 
     * pueda eliminar lógicamente a otro usuario y que se registre en la auditoría.
     * @test
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return void
     */
    public function test_admin_can_soft_delete_another_user(): void
    {
        $admin = User::create([
            'name' => 'Super Admin',
            'email' => 'admin@personeriapacho.gov.co',
            'password' => Hash::make('Password123*'),
            'is_active' => true,
        ]);
        $admin->assignRole('Administrador');

        $editor = User::create([
            'name' => 'Usuario A Eliminar',
            'email' => 'eliminar@personeriapacho.gov.co',
            'password' => Hash::make('Password123*'),
            'is_active' => true,
        ]);
        $editor->assignRole('Editor');

        $token = $admin->createToken('admin-test')->plainTextToken;

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->deleteJson('/api/admin/users/' . $editor->id);

        $response->assertStatus(200)
            ->assertJson([
                'message' => 'Usuario eliminado lógicamente del sistema.',
            ]);

        // Debe estar eliminado con SoftDeletes
        $this->assertNull(User::find($editor->id));
        $this->assertNotNull(User::withTrashed()->find($editor->id)->deleted_at);

        // Registro de auditoría
        $this->assertDatabaseHas('audit_logs', [
            'action' => 'user.deleted',
            'model_id' => $editor->id,
        ]);
    }

    /**
     * Test para verificar que el acceso a roles y auditoría está restringido a administradores.
     * @test
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return void
     */
    public function test_roles_and_audit_access_restricted_to_admin(): void
    {
        $editor = User::create([
            'name' => 'Editor Regular',
            'email' => 'editor@personeriapacho.gov.co',
            'password' => Hash::make('Password123*'),
            'is_active' => true,
        ]);
        $editor->assignRole('Editor');

        $token = $editor->createToken('editor-test')->plainTextToken;

        // Editor no debe poder consultar roles
        $responseRoles = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/admin/roles');
        $responseRoles->assertStatus(403);

        // Editor no debe poder consultar auditoría
        $responseAudit = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/admin/audit-logs');
        $responseAudit->assertStatus(403);
    }
}
