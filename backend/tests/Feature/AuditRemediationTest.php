<?php

namespace Tests\Feature;

use App\Models\FooterLogo;
use App\Models\Menu;
use App\Models\MenuItem;
use App\Models\Notification;
use App\Models\Page;
use App\Models\Pqrsd;
use App\Models\Section;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

/**
 * Cubre las correcciones derivadas de la auditoría técnica (docs/): límites de
 * peticiones, respuesta oficial de PQRSD, adjuntos, permisos de publicación,
 * desactivación de usuarios, profundidad de menús, sanitización XSS, zona
 * horaria local y expiración de tokens.
 */
class AuditRemediationTest extends TestCase
{
    use RefreshDatabase;

    protected User $admin;

    protected string $adminToken;

    protected function setUp(): void
    {
        parent::setUp();

        $this->admin = $this->makeUser('admin-audit@test.gov.co', 'Administrador');
        $this->adminToken = $this->admin->createToken('admin-token')->plainTextToken;
    }

    private function makeUser(string $email, string $role): User
    {
        $user = User::create([
            'name' => 'Usuario '.$email,
            'email' => $email,
            'password' => Hash::make('Password123*'),
            'is_active' => true,
        ]);
        $user->assignRole($role);

        return $user;
    }

    private function asAdmin(): static
    {
        return $this->withHeader('Authorization', 'Bearer '.$this->adminToken);
    }

    private function makePqrsd(array $overrides = []): Pqrsd
    {
        return Pqrsd::create(array_merge([
            'filing_number' => 'PMP-2026-0500',
            'security_hash' => hash('sha256', 'audit-hash'),
            'applicant_type' => 'natural',
            'id_type' => 'CC',
            'id_number' => '5555',
            'first_name' => 'Ana',
            'last_name' => 'Rojas',
            'email' => 'ana@test.com',
            'pqrsd_type' => 'queja',
            'subject' => 'Queja de prueba',
            'description' => 'Descripción de la queja.',
            'status' => 'en_tramite',
        ], $overrides));
    }

    public function test_public_pqrsd_query_is_rate_limited(): void
    {
        $payload = ['filing_number' => 'PMP-2026-0001', 'id_number' => '1'];

        for ($i = 0; $i < 20; $i++) {
            $this->postJson('/api/public/pqrsd/query', $payload)->assertStatus(404);
        }

        $this->postJson('/api/public/pqrsd/query', $payload)->assertStatus(429);
    }

    public function test_marking_pqrsd_as_answered_requires_official_response(): void
    {
        $pqrsd = $this->makePqrsd();

        $this->asAdmin()
            ->patchJson("/api/admin/pqrsd/{$pqrsd->id}/status", ['status' => 'respondido', 'notes' => 'Cierre'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('response_notes');

        $this->asAdmin()
            ->patchJson("/api/admin/pqrsd/{$pqrsd->id}/status", [
                'status' => 'respondido',
                'response_notes' => 'Se dio traslado a la Secretaría de Obras.',
            ])
            ->assertStatus(200);

        $this->postJson('/api/public/pqrsd/query', ['filing_number' => $pqrsd->filing_number, 'id_number' => '5555'])
            ->assertStatus(200)
            ->assertJsonPath('status', 'respondido')
            ->assertJsonPath('response_notes', 'Se dio traslado a la Secretaría de Obras.');
    }

    public function test_admin_listing_includes_applicant_full_name(): void
    {
        $this->makePqrsd();
        $this->makePqrsd(['filing_number' => 'PMP-2026-0501', 'applicant_type' => 'anonimo', 'first_name' => null, 'last_name' => null]);

        $response = $this->asAdmin()->getJson('/api/admin/pqrsd')->assertStatus(200);

        $names = collect($response->json('data'))->pluck('applicant_full_name', 'filing_number');
        $this->assertSame('Ana Rojas', $names['PMP-2026-0500']);
        $this->assertSame('Anónimo', $names['PMP-2026-0501']);
    }

    public function test_pqrsd_attachment_can_be_downloaded_by_authorized_staff_only(): void
    {
        Storage::fake('local');
        Storage::disk('local')->put('pqrsd_attachments/prueba.pdf', '%PDF-1.4 prueba');
        $withFile = $this->makePqrsd(['attached_file_path' => 'pqrsd_attachments/prueba.pdf']);
        $withoutFile = $this->makePqrsd(['filing_number' => 'PMP-2026-0502']);

        $this->asAdmin()->get("/api/admin/pqrsd/{$withFile->id}/attachment")->assertStatus(200)->assertDownload('prueba.pdf');
        $this->asAdmin()->getJson("/api/admin/pqrsd/{$withoutFile->id}/attachment")->assertStatus(404);
        $this->assertDatabaseHas('audit_logs', ['action' => 'pqrsd.attachment_downloaded', 'model_id' => $withFile->id]);

        // Sin token (se limpian el encabezado y el guard cacheado entre peticiones)
        $this->flushHeaders();
        $this->app['auth']->forgetGuards();
        $this->getJson("/api/admin/pqrsd/{$withFile->id}/attachment")->assertStatus(401);
    }

    public function test_status_change_through_page_update_requires_publish_permission(): void
    {
        Role::create(['name' => 'Redactor', 'guard_name' => 'web'])->syncPermissions(['pages.view', 'pages.edit', 'pages.create']);
        $writer = $this->makeUser('redactor@test.gov.co', 'Redactor');
        $token = $writer->createToken('writer')->plainTextToken;

        $page = Page::create(['title' => 'Borrador', 'slug' => 'borrador', 'status' => 'draft', 'created_by' => $this->admin->id]);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->putJson("/api/admin/pages/{$page->id}", ['status' => 'published'])
            ->assertStatus(403);
        $this->assertSame('draft', $page->fresh()->status);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->putJson("/api/admin/pages/{$page->id}", ['title' => 'Borrador editado', 'status' => 'draft'])
            ->assertStatus(200);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->postJson('/api/admin/pages', ['title' => 'Publicada directo', 'status' => 'published'])
            ->assertStatus(403);
    }

    public function test_deactivating_user_revokes_tokens_and_self_deactivation_is_blocked(): void
    {
        $editor = $this->makeUser('editor-audit@test.gov.co', 'Editor');
        $editor->createToken('t1');
        $editor->createToken('t2');

        $this->asAdmin()->putJson("/api/admin/users/{$editor->id}", ['is_active' => false])->assertStatus(200);
        $this->assertSame(0, $editor->tokens()->count());

        $this->asAdmin()->putJson("/api/admin/users/{$this->admin->id}", ['is_active' => false])
            ->assertStatus(422)
            ->assertJsonValidationErrors('is_active');
        $this->assertTrue($this->admin->fresh()->is_active);
    }

    public function test_moving_menu_item_cannot_exceed_two_levels(): void
    {
        $menu = Menu::create(['name' => 'Principal', 'code' => 'audit_menu']);
        $root = MenuItem::create(['menu_id' => $menu->id, 'title' => 'Raíz', 'url' => '/raiz']);
        $child = MenuItem::create(['menu_id' => $menu->id, 'parent_id' => $root->id, 'title' => 'Hijo', 'url' => '/hijo']);
        $other = MenuItem::create(['menu_id' => $menu->id, 'title' => 'Otro', 'url' => '/otro']);

        // Un ítem no puede colgar de un ítem de segundo nivel
        $this->asAdmin()->putJson("/api/admin/menu-items/{$other->id}", ['parent_id' => $child->id])->assertStatus(422);
        // Un ítem con hijos no puede pasar a ser hijo de otro
        $this->asAdmin()->putJson("/api/admin/menu-items/{$root->id}", ['parent_id' => $other->id])->assertStatus(422);
        // Ni ser su propio padre
        $this->asAdmin()->putJson("/api/admin/menu-items/{$other->id}", ['parent_id' => $other->id])->assertStatus(422);
        // Movimiento válido de un nivel
        $this->asAdmin()->putJson("/api/admin/menu-items/{$other->id}", ['parent_id' => $root->id])->assertStatus(200);

        $this->assertDatabaseHas('audit_logs', ['action' => 'menu_item.updated', 'model_id' => $other->id]);
    }

    public function test_sanitizer_blocks_known_xss_bypasses_and_logo_link_content_can_be_updated(): void
    {
        $page = Page::create(['title' => 'XSS', 'slug' => 'xss', 'status' => 'draft', 'created_by' => $this->admin->id]);
        $section = Section::create(['page_id' => $page->id, 'type' => 'text_image']);

        $content = $this->asAdmin()->postJson("/api/admin/sections/{$section->id}/contents", [
            'content_type' => 'text',
            'payload' => ['body' => '<a href=javascript:alert(1)>a</a><a href="jav&#x61;script:alert(2)">b</a><form action="javascript:x"><button>c</button></form><p>ok</p>'],
        ])->assertStatus(201)->json('data');

        $body = $content['payload']['body'];
        $this->assertStringNotContainsStringIgnoringCase('javascript', $body);
        $this->assertStringNotContainsString('jav&#x61;script', $body);
        $this->assertStringNotContainsStringIgnoringCase('<form', $body);
        $this->assertStringContainsString('<p>ok</p>', $body);

        $logos = Section::create(['page_id' => $page->id, 'type' => 'logos_carousel']);
        $logo = $this->asAdmin()->postJson("/api/admin/sections/{$logos->id}/contents", [
            'content_type' => 'logo_link',
            'payload' => ['title' => 'Gov.co', 'link_url' => 'https://www.gov.co'],
        ])->assertStatus(201)->json('data');

        $this->asAdmin()->putJson("/api/admin/section-contents/{$logo['id']}", [
            'content_type' => 'logo_link',
            'payload' => ['title' => 'GOV.CO', 'link_url' => 'https://www.gov.co'],
        ])->assertStatus(200);
    }

    public function test_notification_validity_uses_colombian_calendar_day(): void
    {
        // 23-sep 02:00 UTC = 22-sep 21:00 en Bogotá: un aviso que vence el 22 sigue vigente.
        $this->travelTo(Carbon::parse('2026-09-23 02:00:00', 'UTC'));

        Notification::create(['message' => 'Aviso del 22', 'type' => 'info', 'size' => 'medium', 'ends_at' => '2026-09-22', 'is_active' => true]);

        $this->getJson('/api/public/notifications/active')
            ->assertStatus(200)
            ->assertJsonCount(1, 'data');
    }

    public function test_admin_tokens_expire_after_configured_minutes(): void
    {
        $this->asAdmin()->getJson('/api/auth/me')->assertStatus(200);

        $this->travel(config('sanctum.expiration') + 1)->minutes();
        $this->app['auth']->forgetGuards();

        $this->asAdmin()->getJson('/api/auth/me')->assertStatus(401);
    }

    public function test_footer_logo_urls_respect_column_length(): void
    {
        $this->asAdmin()->postJson('/api/admin/footer-logos', [
            'title' => 'Largo',
            'link_url' => 'https://example.com/'.str_repeat('a', 300),
            'image_url' => 'https://example.com/logo.png',
        ])->assertStatus(422)->assertJsonValidationErrors('link_url');

        $this->assertSame(0, FooterLogo::count());
    }
}
