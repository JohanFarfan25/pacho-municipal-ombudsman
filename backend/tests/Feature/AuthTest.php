<?php

namespace Tests\Feature;

use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class AuthTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
    }

    /***
     * Test de integración para la autenticación administrativa mediante Laravel Sanctum.
     * Verifica que un usuario con credenciales válidas pueda iniciar sesión,
     * que un usuario con credenciales inválidas no pueda iniciar sesión,
     * y que un usuario inactivo no pueda iniciar sesión. También prueba el
     * acceso a la ruta /api/auth/me y la funcionalidad de cierre de sesión.
     * Además, comprueba que se registren correctamente los eventos de auditoría
     * para los intentos de inicio de sesión exitosos y fallidos, así como para
     * el cierre de sesión.
     * @test
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return void
     */
    public function test_user_can_login_with_valid_credentials(): void
    {
        $user = User::create([
            'name' => 'Carlos Administrador',
            'email' => 'admin@personeriapacho.gov.co',
            'password' => Hash::make('PasswordSeguro123*'),
            'is_active' => true,
        ]);
        $user->assignRole('Administrador');

        $response = $this->postJson('/api/auth/login', [
            'email' => 'admin@personeriapacho.gov.co',
            'password' => 'PasswordSeguro123*',
        ]);

        $response->assertStatus(200)
            ->assertJsonStructure([
                'message',
                'token',
                'token_type',
                'user' => [
                    'id',
                    'name',
                    'email',
                    'is_active',
                    'roles',
                    'permissions',
                ],
            ]);

        $this->assertEquals('Carlos Administrador', $response->json('user.name'));
        $this->assertContains('Administrador', $response->json('user.roles'));
        $this->assertNotEmpty($response->json('token'));

        // Verificar registro de auditoría
        $this->assertDatabaseHas('audit_logs', [
            'user_id' => $user->id,
            'action' => 'auth.login_success',
        ]);
    }

    /** 
     * Test para verificar que un usuario no pueda iniciar sesión con credenciales inválidas.
     * @test
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return void
     * 
     */
    public function test_user_cannot_login_with_invalid_credentials(): void
    {
        $user = User::create([
            'name' => 'Usuario Prueba',
            'email' => 'prueba@personeriapacho.gov.co',
            'password' => Hash::make('PasswordCorrecto123*'),
            'is_active' => true,
        ]);

        $response = $this->postJson('/api/auth/login', [
            'email' => 'prueba@personeriapacho.gov.co',
            'password' => 'ContraseñaErronea',
        ]);

        $response->assertStatus(401)
            ->assertJson([
                'message' => 'Credenciales de acceso inválidas.',
            ]);

        // Verificar que se registró el intento fallido en auditoría
        $this->assertDatabaseHas('audit_logs', [
            'action' => 'auth.login_failed',
        ]);
    }

    /** 
     * Test para verificar que un usuario inactivo no pueda iniciar sesión.
     * @test
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return void
     * 
     */
    public function test_inactive_user_cannot_login(): void
    {
        $user = User::create([
            'name' => 'Usuario Inactivo',
            'email' => 'inactivo@personeriapacho.gov.co',
            'password' => Hash::make('Password123*'),
            'is_active' => false,
        ]);

        $response = $this->postJson('/api/auth/login', [
            'email' => 'inactivo@personeriapacho.gov.co',
            'password' => 'Password123*',
        ]);

        $response->assertStatus(403)
            ->assertJson([
                'message' => 'La cuenta de usuario se encuentra desactivada.',
            ]);
    }

    /** 
     * Test para verificar que un usuario autenticado pueda acceder a la ruta /api/auth/me.
     * @test
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return void
     * 
     */
    public function test_authenticated_user_can_access_me_endpoint(): void
    {
        $user = User::create([
            'name' => 'Editor Oficial',
            'email' => 'editor@personeriapacho.gov.co',
            'password' => Hash::make('Password123*'),
            'is_active' => true,
        ]);
        $user->assignRole('Editor');

        $token = $user->createToken('test-token')->plainTextToken;

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/auth/me');

        $response->assertStatus(200)
            ->assertJson([
                'user' => [
                    'id' => $user->id,
                    'name' => 'Editor Oficial',
                    'email' => 'editor@personeriapacho.gov.co',
                    'is_active' => true,
                ],
            ]);

        $this->assertContains('Editor', $response->json('user.roles'));
    }

    /** 
     * Test para verificar que un usuario autenticado pueda cerrar sesión correctamente.
     * @test
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return void
     */
    public function test_authenticated_user_can_logout(): void
    {
        $user = User::create([
            'name' => 'Admin Para Logout',
            'email' => 'logout@personeriapacho.gov.co',
            'password' => Hash::make('Password123*'),
            'is_active' => true,
        ]);
        $user->assignRole('Administrador');

        $token = $user->createToken('test-token')->plainTextToken;

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/auth/logout');

        $response->assertStatus(200)
            ->assertJson([
                'message' => 'Sesión cerrada correctamente.',
            ]);

        // Verificar que el token fue eliminado de la base de datos
        $this->assertCount(0, $user->fresh()->tokens);

        // Verificar auditoría
        $this->assertDatabaseHas('audit_logs', [
            'user_id' => $user->id,
            'action' => 'auth.logout',
        ]);
    }

    /** 
     * Test para verificar que un usuario no autenticado no pueda acceder a rutas protegidas.
     * @test
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return void
     *
     */
    public function test_unauthenticated_request_cannot_access_protected_routes(): void
    {
        $response = $this->getJson('/api/auth/me');

        $response->assertStatus(401);
    }
}
