<?php

namespace Tests\Feature;

use App\Models\Pqrsd;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

/**
 * Autorización de tratamiento de datos personales en la radicación (Ley 1581
 * de 2012) y protección del rol Administrador.
 */
class DataConsentAndAdminProtectionTest extends TestCase
{
    use RefreshDatabase;

    protected User $admin;

    protected string $adminToken;

    protected function setUp(): void
    {
        parent::setUp();

        // El Administrador que crea la migración se desactiva para que cada
        // escenario controle cuántos administradores activos hay.
        User::where('email', 'admin@personeria-pacho.gov.co')->update(['is_active' => false]);

        $this->admin =$this->makeUser('admin-protect@test.gov.co', 'Administrador');
        $this->adminToken = $this->admin->createToken('admin-token')->plainTextToken;
    }

    private function makeUser(string $email, string $role, bool $active = true): User
    {
        $user = User::create([
            'name' => 'Usuario '.$email,
            'email' => $email,
            'password' => Hash::make('Password123*'),
            'is_active' => $active,
        ]);
        $user->assignRole($role);

        return $user;
    }

    private function asAdmin(): static
    {
        return $this->withHeader('Authorization', 'Bearer '.$this->adminToken);
    }

    private function anonymousPayload(array $overrides = []): array
    {
        return array_merge([
            'applicant_type' => 'anonimo',
            'pqrsd_type' => 'denuncia',
            'subject' => 'Denuncia de prueba',
            'description' => 'Descripción de la denuncia de prueba.',
        ], $overrides);
    }

    public function test_filing_requires_data_processing_consent(): void
    {
        $this->postJson('/api/public/pqrsd', $this->anonymousPayload())
            ->assertStatus(422)
            ->assertJsonValidationErrors('data_consent');

        $this->postJson('/api/public/pqrsd', $this->anonymousPayload(['data_consent' => '0']))
            ->assertStatus(422)
            ->assertJsonValidationErrors('data_consent');

        $this->assertSame(0, Pqrsd::count());
    }

    public function test_consent_date_is_stored_and_returned_in_certificate(): void
    {
        $response = $this->postJson('/api/public/pqrsd', $this->anonymousPayload(['data_consent' => '1']))
            ->assertStatus(201);

        $pqrsd = Pqrsd::first();
        $this->assertNotNull($pqrsd->data_consent_at);
        $response->assertJsonPath('constancia.data_consent_at', $pqrsd->data_consent_at->format('Y-m-d H:i:s'));
    }

    public function test_admin_role_is_flagged_as_protected(): void
    {
        $roles = collect($this->asAdmin()->getJson('/api/admin/roles')->assertStatus(200)->json('data'))
            ->pluck('is_protected', 'name');

        $this->assertTrue($roles['Administrador']);
        $this->assertFalse($roles['Editor']);
    }

    public function test_admin_role_cannot_lose_permissions_be_renamed_or_deleted(): void
    {
        $role = Role::findByName('Administrador', 'web');

        $this->asAdmin()->putJson("/api/admin/roles/{$role->id}", ['permissions' => ['pages.view']])
            ->assertStatus(422)->assertJsonValidationErrors('permissions');
        $this->asAdmin()->putJson("/api/admin/roles/{$role->id}", ['permissions' => []])
            ->assertStatus(422)->assertJsonValidationErrors('permissions');
        $this->asAdmin()->putJson("/api/admin/roles/{$role->id}", ['name' => 'Superusuario'])
            ->assertStatus(422)->assertJsonValidationErrors('name');
        $this->asAdmin()->deleteJson("/api/admin/roles/{$role->id}")->assertStatus(422);

        $this->assertSame(Permission::count(), $role->fresh()->permissions()->count());
        $this->assertSame('Administrador', $role->fresh()->name);

        // Guardarlo con todos los permisos sigue permitido
        $this->asAdmin()->putJson("/api/admin/roles/{$role->id}", ['permissions' => Permission::pluck('name')->all()])
            ->assertStatus(200);
    }

    public function test_admin_cannot_remove_own_admin_role(): void
    {
        $this->makeUser('otro-admin@test.gov.co', 'Administrador');

        $this->asAdmin()->putJson("/api/admin/users/{$this->admin->id}", ['roles' => ['Editor']])
            ->assertStatus(422)->assertJsonValidationErrors('roles');

        $this->assertTrue($this->admin->fresh()->hasRole('Administrador'));
    }

    public function test_last_active_admin_cannot_be_demoted_deactivated_or_deleted(): void
    {
        $other = $this->makeUser('segundo-admin@test.gov.co', 'Administrador');
        $otherToken = $other->createToken('other')->plainTextToken;

        // El segundo admin desactiva al primero: $other queda como único administrador activo
        $this->withHeader('Authorization', 'Bearer '.$otherToken)
            ->putJson("/api/admin/users/{$this->admin->id}", ['is_active' => false])
            ->assertStatus(200);

        // Un tercer administrador inactivo no cuenta como administrador disponible
        $this->makeUser('admin-inactivo@test.gov.co', 'Administrador', active: false);

        // El último admin activo no puede perder el rol ni ser desactivado/eliminado
        $manager = $this->makeUser('gestor@test.gov.co', 'Editor');
        Role::findByName('Editor', 'web')->givePermissionTo('users.manage');
        $managerToken = $manager->createToken('manager')->plainTextToken;
        $this->app['auth']->forgetGuards();

        $asManager = fn () => $this->flushHeaders()->withHeader('Authorization', 'Bearer '.$managerToken);

        $asManager()->putJson("/api/admin/users/{$other->id}", ['roles' => ['Editor']])
            ->assertStatus(422)->assertJsonValidationErrors('roles');
        $asManager()->putJson("/api/admin/users/{$other->id}", ['is_active' => false])
            ->assertStatus(422)->assertJsonValidationErrors('is_active');
        $asManager()->deleteJson("/api/admin/users/{$other->id}")->assertStatus(422);

        $this->assertTrue($other->fresh()->is_active);
        $this->assertTrue($other->fresh()->hasRole('Administrador'));
        $this->assertNull($other->fresh()->deleted_at);
    }

    public function test_admin_can_be_demoted_when_another_active_admin_exists(): void
    {
        $other = $this->makeUser('tercer-admin@test.gov.co', 'Administrador');

        $this->asAdmin()->putJson("/api/admin/users/{$other->id}", ['roles' => ['Editor']])->assertStatus(200);
        $this->assertFalse($other->fresh()->hasRole('Administrador'));
    }
}
