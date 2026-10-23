<?php

namespace Tests\Feature;

use App\Models\Page;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class PageManagementTest extends TestCase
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
            'name' => 'Admin Test',
            'email' => 'admin@test.gov.co',
            'password' => Hash::make('Password123*'),
            'is_active' => true,
        ]);
        $this->admin->assignRole('Administrador');
        $this->adminToken = $this->admin->createToken('admin-token')->plainTextToken;

        $this->editor = User::create([
            'name' => 'Editor Test',
            'email' => 'editor@test.gov.co',
            'password' => Hash::make('Password123*'),
            'is_active' => true,
        ]);
        $this->editor->assignRole('Editor');
        $this->editorToken = $this->editor->createToken('editor-token')->plainTextToken;
    }

    public function test_can_list_pages_with_filters(): void
    {
        Page::create([
            'title' => 'Página Pública 1',
            'slug' => 'pagina-publica-1',
            'status' => 'published',
            'created_by' => $this->admin->id,
        ]);

        Page::create([
            'title' => 'Borrador Confidencial',
            'slug' => 'borrador-confidencial',
            'status' => 'draft',
            'created_by' => $this->admin->id,
        ]);

        // Listar todas
        $response = $this->withHeader('Authorization', 'Bearer ' . $this->adminToken)
            ->getJson('/api/admin/pages');
        $response->assertStatus(200);
        // Las 7 páginas obligatorias que crea la migración más las 2 del test
        $this->assertEquals(Page::count(), $response->json('total'));
        $this->assertEquals(9, $response->json('total'));

        // Filtrar por estado draft
        $responseFilter = $this->withHeader('Authorization', 'Bearer ' . $this->adminToken)
            ->getJson('/api/admin/pages?status=draft');
        $responseFilter->assertStatus(200);
        $this->assertEquals(1, $responseFilter->json('total'));
        $this->assertEquals('borrador-confidencial', $responseFilter->json('data.0.slug'));
    }

    public function test_can_create_page_with_auto_generated_slug(): void
    {
        $payload = [
            'title' => 'Conoce a la Personera Municipal',
            'summary' => 'Perfil institucional de la Personera de Pacho',
            'status' => 'draft',
            'meta_title' => 'Personera Municipal de Pacho',
            'meta_description' => 'Trayectoria y funciones de la personera.',
        ];

        $response = $this->withHeader('Authorization', 'Bearer ' . $this->editorToken)
            ->postJson('/api/admin/pages', $payload);

        $response->assertStatus(201)
            ->assertJson([
                'message' => 'Página creada exitosamente.',
                'data' => [
                    'title' => 'Conoce a la Personera Municipal',
                    'slug' => 'conoce-a-la-personera-municipal',
                    'status' => 'draft',
                ],
            ]);

        $this->assertDatabaseHas('pages', [
            'slug' => 'conoce-a-la-personera-municipal',
            'created_by' => $this->editor->id,
        ]);

        // Verificar auditoría
        $this->assertDatabaseHas('audit_logs', [
            'action' => 'page.created',
        ]);
    }

    public function test_cannot_create_page_with_duplicate_slug(): void
    {
        Page::create([
            'title' => 'Página Duplicada',
            'slug' => 'pagina-duplicada',
            'status' => 'draft',
            'created_by' => $this->admin->id,
        ]);

        $response = $this->withHeader('Authorization', 'Bearer ' . $this->adminToken)
            ->postJson('/api/admin/pages', [
                'title' => 'Otra Página Con Mismo Slug',
                'slug' => 'pagina-duplicada',
            ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['slug']);
    }

    public function test_page_status_transition_to_published(): void
    {
        $page = Page::create([
            'title' => 'Informe de Gestión 2025',
            'slug' => 'informe-gestion-2025',
            'status' => 'draft',
            'created_by' => $this->editor->id,
        ]);

        $this->assertNull($page->published_at);

        $response = $this->withHeader('Authorization', 'Bearer ' . $this->editorToken)
            ->patchJson("/api/admin/pages/{$page->id}/status", [
                'status' => 'published',
            ]);

        $response->assertStatus(200);

        $freshPage = $page->fresh();
        $this->assertEquals('published', $freshPage->status);
        $this->assertNotNull($freshPage->published_at);

        // Registro de auditoría del cambio de estado
        $this->assertDatabaseHas('audit_logs', [
            'action' => 'page.status_changed',
            'model_id' => $page->id,
        ]);
    }

    public function test_page_soft_delete_preserves_database_record(): void
    {
        $page = Page::create([
            'title' => 'Página a Eliminar',
            'slug' => 'pagina-a-eliminar',
            'status' => 'published',
            'created_by' => $this->admin->id,
        ]);

        $pageId = $page->id;

        $response = $this->withHeader('Authorization', 'Bearer ' . $this->adminToken)
            ->deleteJson("/api/admin/pages/{$pageId}");

        $response->assertStatus(200);

        // No aparece en consultas normales
        $this->assertNull(Page::find($pageId));

        // Permanece en la base de datos con SoftDeletes
        $deleted = Page::withTrashed()->find($pageId);
        $this->assertNotNull($deleted);
        $this->assertNotNull($deleted->deleted_at);

        // Registro de auditoría
        $this->assertDatabaseHas('audit_logs', [
            'action' => 'page.deleted',
            'model_id' => $pageId,
        ]);
    }

    public function test_public_page_endpoint_returns_only_published_pages(): void
    {
        // 1. Página en borrador
        Page::create([
            'title' => 'Borrador Oculto',
            'slug' => 'borrador-oculto',
            'status' => 'draft',
            'created_by' => $this->admin->id,
        ]);

        // 2. Página publicada
        Page::create([
            'title' => 'Misión y Visión Institucional',
            'slug' => 'mision-y-vision',
            'status' => 'published',
            'published_at' => now(),
            'created_by' => $this->admin->id,
        ]);

        // Consulta pública de borrador debe ser 404
        $responseDraft = $this->getJson('/api/public/pages/borrador-oculto');
        $responseDraft->assertStatus(404);

        // Consulta pública de página publicada debe ser 200
        $responsePublished = $this->getJson('/api/public/pages/mision-y-vision');
        $responsePublished->assertStatus(200)
            ->assertJson([
                'data' => [
                    'title' => 'Misión y Visión Institucional',
                    'slug' => 'mision-y-vision',
                    'status' => 'published',
                ],
            ]);
    }
}
