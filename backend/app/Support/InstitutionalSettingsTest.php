<?php

namespace Tests\Feature;

use App\Models\AuditLog;
use App\Models\InstitutionalSetting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

/**
 * La configuración institucional la crea la migración y el pie de página
 * del portal la lee desde /api/public/settings.
 */
class InstitutionalSettingsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
    }

    private function tokenFor(string $role): string
    {
        $user = User::create([
            'name' => "Usuario $role",
            'email' => strtolower($role) . '.settings@personeria-pacho.gov.co',
            'password' => Hash::make('Password123*'),
            'is_active' => true,
        ]);
        $user->assignRole($role);

        return $user->createToken('settings-token')->plainTextToken;
    }

    public function test_migration_creates_base_settings(): void
    {
        $this->assertSame(32, InstitutionalSetting::count());
        $this->assertSame('899.999.314-1', InstitutionalSetting::get('entity_nit'));
        $this->assertSame('quejas.denuncias@personeria-pacho.gov.co', InstitutionalSetting::get('email_contact'));
        $this->assertNull(InstitutionalSetting::get('x_url'));
    }

    public function test_public_endpoint_returns_only_public_keys(): void
    {
        $response = $this->getJson('/api/public/settings')->assertOk();

        $response->assertJsonPath('data.entity_nit', '899.999.314-1')
            ->assertJsonPath('data.resolution_badge', 'Resolución 017 de 2024')
            ->assertJsonMissingPath('data.primary_color')
            ->assertJsonMissingPath('data.font_family');
    }

    public function test_administrator_updates_settings_and_it_is_audited(): void
    {
        $this->withToken($this->tokenFor('Administrador'))
            ->putJson('/api/admin/settings', ['settings' => [
                'youtube_url' => 'https://youtube.com/@PersoneriaPacho',
                'facebook_url' => '',
                'entity_nit' => '899.999.314-1',
            ]])
            ->assertOk();

        $this->assertSame('https://youtube.com/@PersoneriaPacho', InstitutionalSetting::get('youtube_url'));
        $this->assertNull(InstitutionalSetting::get('facebook_url'));

        $log = AuditLog::where('action', 'institutional_settings.updated')->sole();
        $this->assertSame(['youtube_url', 'facebook_url'], array_keys($log->new_values));
    }

    public function test_invalid_url_email_and_unknown_keys_are_rejected(): void
    {
        $token = $this->tokenFor('Administrador');

        $this->withToken($token)
            ->putJson('/api/admin/settings', ['settings' => ['tiktok_url' => 'javascript:alert(1)']])
            ->assertStatus(422)->assertJsonValidationErrors('settings.tiktok_url');

        $this->withToken($token)
            ->putJson('/api/admin/settings', ['settings' => ['email_contact' => 'no-es-correo']])
            ->assertStatus(422)->assertJsonValidationErrors('settings.email_contact');

        $this->withToken($token)
            ->putJson('/api/admin/settings', ['settings' => ['clave_inventada' => 'x']])
            ->assertStatus(422)->assertJsonValidationErrors('settings');

        $this->assertSame(32, InstitutionalSetting::count());
    }

    public function test_editor_without_permission_cannot_manage_settings(): void
    {
        $token = $this->tokenFor('Editor');

        $this->withToken($token)->getJson('/api/admin/settings')->assertForbidden();
        $this->withToken($token)
            ->putJson('/api/admin/settings', ['settings' => ['x_url' => 'https://x.com/pacho']])
            ->assertForbidden();
    }
}