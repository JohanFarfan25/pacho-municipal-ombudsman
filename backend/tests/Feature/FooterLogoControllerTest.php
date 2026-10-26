<?php

namespace Tests\Feature;

use App\Models\FooterLogo;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Spatie\Permission\Models\Permission;
use Tests\TestCase;

class FooterLogoControllerTest extends TestCase
{
    use RefreshDatabase;

    private User $authorizedUser;

    protected function setUp(): void
    {
        parent::setUp();

        Permission::findOrCreate('footer_logos.manage', 'web');

        $this->authorizedUser = User::factory()->create();
        $this->authorizedUser->givePermissionTo('footer_logos.manage');
    }

    private function createFooterLogo(array $attributes = []): FooterLogo
    {
        return FooterLogo::create(array_merge([
            'title' => 'Logo institucional',
            'link_url' => 'https://www.gov.co',
            'image_url' => 'https://example.com/logo.png',
            'order' => 1,
            'is_visible' => true,
        ], $attributes));
    }

    public function test_public_index_returns_only_visible_logos_in_order(): void
    {
        $secondLogo = $this->createFooterLogo([
            'title' => 'Segundo logo',
            'order' => 2,
            'is_visible' => true,
        ]);

        $firstLogo = $this->createFooterLogo([
            'title' => 'Primer logo',
            'order' => 1,
            'is_visible' => true,
        ]);

        $this->createFooterLogo([
            'title' => 'Logo oculto',
            'order' => 0,
            'is_visible' => false,
        ]);

        $response = $this->getJson('/api/public/footer-logos');

        $response
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.id', $firstLogo->id)
            ->assertJsonPath('data.1.id', $secondLogo->id)
            ->assertJsonMissing(['title' => 'Logo oculto']);

        $response->assertJsonStructure([
            'data' => [
                '*' => [
                    'id',
                    'title',
                    'link_url',
                    'image_url',
                ],
            ],
        ]);
    }

    public function test_admin_index_requires_authentication(): void
    {
        $this->getJson('/api/admin/footer-logos')
            ->assertUnauthorized();
    }

    public function test_admin_index_requires_permission(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user, 'sanctum')
            ->getJson('/api/admin/footer-logos')
            ->assertForbidden();
    }

    public function test_authorized_user_can_list_all_logos(): void
    {
        $this->createFooterLogo(['is_visible' => true]);
        $this->createFooterLogo([
            'title' => 'Logo oculto',
            'is_visible' => false,
            'order' => 2,
        ]);

        $this->actingAs($this->authorizedUser, 'sanctum')
            ->getJson('/api/admin/footer-logos')
            ->assertOk()
            ->assertJsonCount(2, 'data');
    }

    public function test_authorized_user_can_create_logo(): void
    {
        $payload = [
            'title' => 'Gobierno de Colombia',
            'link_url' => 'https://www.gov.co',
            'image_url' => 'https://example.com/gov.png',
            'order' => 1,
            'is_visible' => true,
        ];

        $this->actingAs($this->authorizedUser, 'sanctum')
            ->postJson('/api/admin/footer-logos', $payload)
            ->assertCreated()
            ->assertJsonPath('message', 'Logo agregado exitosamente.')
            ->assertJsonPath('data.title', 'Gobierno de Colombia');

        $this->assertDatabaseHas('footer_logos', [
            'title' => 'Gobierno de Colombia',
            'link_url' => 'https://www.gov.co',
            'is_visible' => true,
        ]);
    }

    public function test_store_assigns_next_order_when_order_is_omitted(): void
    {
        $this->createFooterLogo(['order' => 1]);
        $this->createFooterLogo(['order' => 2]);

        $payload = [
            'title' => 'Nuevo logo',
            'link_url' => 'https://example.com',
            'image_url' => 'https://example.com/new-logo.png',
        ];

        $this->actingAs($this->authorizedUser, 'sanctum')
            ->postJson('/api/admin/footer-logos', $payload)
            ->assertCreated()
            ->assertJsonPath('data.order', 3)
            ->assertJsonPath('data.is_visible', true);
    }

    public function test_authorized_user_can_update_logo(): void
    {
        $logo = $this->createFooterLogo();

        $payload = [
            'title' => 'Logo actualizado',
            'link_url' => 'https://www.gov.co',
            'image_url' => 'https://example.com/updated.png',
            'order' => 3,
            'is_visible' => false,
        ];

        $this->actingAs($this->authorizedUser, 'sanctum')
            ->putJson("/api/admin/footer-logos/{$logo->id}", $payload)
            ->assertOk()
            ->assertJsonPath('message', 'Logo actualizado exitosamente.')
            ->assertJsonPath('data.title', 'Logo actualizado')
            ->assertJsonPath('data.is_visible', false);

        $this->assertDatabaseHas('footer_logos', [
            'id' => $logo->id,
            'title' => 'Logo actualizado',
            'is_visible' => false,
            'order' => 3,
        ]);
    }

    public function test_update_rejects_invalid_media_id(): void
    {
        $logo = $this->createFooterLogo();

        $this->actingAs($this->authorizedUser, 'sanctum')
            ->putJson("/api/admin/footer-logos/{$logo->id}", [
                'media_id' => 999999,
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['media_id']);
    }

    public function test_authorized_user_can_reorder_logos(): void
    {
        $firstLogo = $this->createFooterLogo(['order' => 1]);
        $secondLogo = $this->createFooterLogo([
            'title' => 'Segundo logo',
            'order' => 2,
        ]);

        $this->actingAs($this->authorizedUser, 'sanctum')
            ->postJson('/api/admin/footer-logos/reorder', [
                'logos' => [
                    ['id' => $firstLogo->id, 'order' => 2],
                    ['id' => $secondLogo->id, 'order' => 1],
                ],
            ])
            ->assertOk()
            ->assertJsonPath(
                'message',
                'Orden actualizado exitosamente.'
            );

        $this->assertDatabaseHas('footer_logos', [
            'id' => $firstLogo->id,
            'order' => 2,
        ]);

        $this->assertDatabaseHas('footer_logos', [
            'id' => $secondLogo->id,
            'order' => 1,
        ]);
    }

    public function test_reorder_rejects_nonexistent_logo(): void
    {
        $this->actingAs($this->authorizedUser, 'sanctum')
            ->postJson('/api/admin/footer-logos/reorder', [
                'logos' => [
                    ['id' => 999999, 'order' => 1],
                ],
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['logos.0.id']);
    }

    public function test_authorized_user_can_delete_logo(): void
    {
        $logo = $this->createFooterLogo();

        $this->actingAs($this->authorizedUser, 'sanctum')
            ->deleteJson("/api/admin/footer-logos/{$logo->id}")
            ->assertOk()
            ->assertJsonPath(
                'message',
                'Logo eliminado lógicamente del sistema.'
            );

        $this->assertSoftDeleted('footer_logos', [
            'id' => $logo->id,
        ]);
    }
}
