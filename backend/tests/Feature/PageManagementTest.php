<?php

namespace Tests\Feature;

use App\Models\AuditLog;
use App\Models\Document;
use App\Models\Page;
use App\Models\Section;
use App\Models\SectionContent;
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
        // Las 8 páginas obligatorias que crean las migraciones más las 2 del test
        $this->assertEquals(Page::count(), $response->json('total'));
        $this->assertEquals(10, $response->json('total'));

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

    public function test_status_change_audit_includes_published_at(): void
    {
        $page = Page::create([
            'title' => 'Plan Anticorrupción',
            'slug' => 'plan-anticorrupcion',
            'status' => 'draft',
            'created_by' => $this->admin->id,
        ]);

        $this->withHeader('Authorization', 'Bearer ' . $this->adminToken)
            ->patchJson("/api/admin/pages/{$page->id}/status", ['status' => 'published'])
            ->assertStatus(200);

        $log = AuditLog::where('action', 'page.status_changed')
            ->where('model_id', $page->id)
            ->latest('id')
            ->firstOrFail();

        $this->assertEquals('published', $log->new_values['status']);
        $this->assertNotNull($log->new_values['published_at']);
    }

    public function test_admin_page_detail_includes_section_contents_in_order(): void
    {
        $page = Page::create([
            'title' => 'Página con Secciones',
            'slug' => 'pagina-con-secciones',
            'status' => 'draft',
            'created_by' => $this->admin->id,
        ]);

        $section = Section::create([
            'page_id' => $page->id,
            'type' => 'text_image',
            'layout' => '100',
            'title' => 'Bloque',
            'order' => 1,
            'is_visible' => false,
        ]);

        SectionContent::create([
            'section_id' => $section->id,
            'content_type' => 'text',
            'payload' => ['headline' => 'Segundo'],
            'order' => 2,
        ]);
        SectionContent::create([
            'section_id' => $section->id,
            'content_type' => 'text',
            'payload' => ['headline' => 'Primero'],
            'order' => 1,
        ]);

        $response = $this->withHeader('Authorization', 'Bearer ' . $this->adminToken)
            ->getJson("/api/admin/pages/{$page->id}");

        $response->assertStatus(200);

        // El editor del admin consume la clave section_contents e incluye secciones ocultas.
        $contents = $response->json('data.sections.0.section_contents');
        $this->assertCount(2, $contents);
        $this->assertEquals('Primero', $contents[0]['payload']['headline']);
        $this->assertEquals('Segundo', $contents[1]['payload']['headline']);
    }

    public function test_public_page_returns_spanish_404_message_when_not_available(): void
    {
        Page::create([
            'title' => 'Borrador Privado',
            'slug' => 'borrador-privado',
            'status' => 'draft',
            'created_by' => $this->admin->id,
        ]);

        $message = 'Página institucional no encontrada o no disponible públicamente.';

        $this->getJson('/api/public/pages/borrador-privado')
            ->assertStatus(404)
            ->assertJson(['message' => $message]);

        $this->getJson('/api/public/pages/no-existe')
            ->assertStatus(404)
            ->assertJson(['message' => $message]);
    }

    public function test_public_page_includes_non_derogated_documents_newest_first(): void
    {
        $page = Page::create([
            'title' => 'Normatividad Interna',
            'slug' => 'normatividad-interna',
            'status' => 'published',
            'published_at' => now(),
            'created_by' => $this->admin->id,
        ]);

        $makeDocument = fn (string $title, string $validity, string $createdAt) => Document::forceCreate([
            'title' => $title,
            'file_path' => 'documents/' . str($title)->slug() . '.pdf',
            'file_format' => 'pdf',
            'file_size' => 1024,
            'validity' => $validity,
            'uploaded_by' => $this->admin->id,
            'page_id' => $page->id,
            'created_at' => $createdAt,
            'updated_at' => $createdAt,
        ]);

        $makeDocument('Resolución Antigua', 'vigente', '2026-01-10 08:00:00');
        $makeDocument('Resolución Reciente', 'modificada', '2026-03-10 08:00:00');
        $makeDocument('Resolución Derogada', 'derogada', '2026-04-10 08:00:00');

        $response = $this->getJson('/api/public/pages/normatividad-interna');

        $response->assertStatus(200);

        $titles = array_column($response->json('data.documents'), 'title');
        $this->assertSame(['Resolución Reciente', 'Resolución Antigua'], $titles);
    }
}
