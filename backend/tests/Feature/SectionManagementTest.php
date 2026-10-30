<?php

namespace Tests\Feature;

use App\Models\Page;
use App\Models\Section;
use App\Models\SectionContent;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class SectionManagementTest extends TestCase
{
    use RefreshDatabase;

    protected User $editor;
    protected string $editorToken;
    protected Page $page;

    protected function setUp(): void
    {
        parent::setUp();

        $this->editor = User::create([
            'name' => 'Editor CMS',
            'email' => 'editor@personeria-pacho.gov.co',
            'password' => Hash::make('Password123*'),
            'is_active' => true,
        ]);
        $this->editor->assignRole('Editor');
        $this->editorToken = $this->editor->createToken('editor-token')->plainTextToken;

        $this->page = Page::create([
            'title' => 'Página Con Secciones',
            'slug' => 'pagina-con-secciones',
            'status' => 'published',
            'published_at' => now(),
            'created_by' => $this->editor->id,
        ]);
    }

    public function test_can_create_sections_with_valid_types_and_layouts(): void
    {
        $payload = [
            'type' => 'banner',
            'layout' => '100',
            'title' => 'Banner de Bienvenida',
            'is_visible' => true,
        ];

        $response = $this->withHeader('Authorization', 'Bearer ' . $this->editorToken)
            ->postJson("/api/admin/pages/{$this->page->id}/sections", $payload);

        $response->assertStatus(201)
            ->assertJson([
                'message' => 'Sección creada exitosamente.',
                'data' => [
                    'page_id' => $this->page->id,
                    'type' => 'banner',
                    'layout' => '100',
                    'title' => 'Banner de Bienvenida',
                ],
            ]);

        $this->assertDatabaseHas('sections', [
            'page_id' => $this->page->id,
            'type' => 'banner',
        ]);
    }

    public function test_rejects_invalid_section_type_or_layout(): void
    {
        $responseType = $this->withHeader('Authorization', 'Bearer ' . $this->editorToken)
            ->postJson("/api/admin/pages/{$this->page->id}/sections", [
                'type' => 'custom_free_javascript_block', // Tipo no permitido
                'layout' => '100',
            ]);
        $responseType->assertStatus(422)
            ->assertJsonValidationErrors(['type']);

        $responseLayout = $this->withHeader('Authorization', 'Bearer ' . $this->editorToken)
            ->postJson("/api/admin/pages/{$this->page->id}/sections", [
                'type' => 'news',
                'layout' => '99_1', // Layout no permitido
            ]);
        $responseLayout->assertStatus(422)
            ->assertJsonValidationErrors(['layout']);
    }

    public function test_can_add_structured_content_to_section(): void
    {
        $section = Section::create([
            'page_id' => $this->page->id,
            'type' => 'links_cards',
            'layout' => '33_33_33',
            'title' => 'Trámites Frecuentes',
            'order' => 1,
            'is_visible' => true,
        ]);

        $contentPayload = [
            'content_type' => 'card_link',
            'payload' => [
                'title' => 'Radicar PQRSD',
                'description' => 'Presente sus peticiones, quejas o reclamos en línea.',
                'url' => '/pqrsd',
                'icon' => 'file-text',
            ],
            'order' => 1,
        ];

        $response = $this->withHeader('Authorization', 'Bearer ' . $this->editorToken)
            ->postJson("/api/admin/sections/{$section->id}/contents", $contentPayload);

        $response->assertStatus(201)
            ->assertJson([
                'message' => 'Contenido estructurado agregado exitosamente.',
                'data' => [
                    'section_id' => $section->id,
                    'content_type' => 'card_link',
                ],
            ]);

        $this->assertDatabaseHas('section_contents', [
            'section_id' => $section->id,
            'content_type' => 'card_link',
        ]);
    }

    public function test_xss_payload_is_sanitized_in_section_content(): void
    {
        $section = Section::create([
            'page_id' => $this->page->id,
            'type' => 'text_image',
            'layout' => '50_50',
            'title' => 'Sección con Contenido de Prueba',
            'order' => 1,
        ]);

        $maliciousPayload = [
            'content_type' => 'text',
            'payload' => [
                'headline' => 'Noticia Importante <script>alert("XSS")</script>',
                'body' => '<p>Texto legítimo</p><img src="test.jpg" onerror="alert(document.cookie)"><a href="javascript:void(0)">Enlace peligroso</a>',
            ],
        ];

        $response = $this->withHeader('Authorization', 'Bearer ' . $this->editorToken)
            ->postJson("/api/admin/sections/{$section->id}/contents", $maliciousPayload);

        $response->assertStatus(201);

        $createdContent = SectionContent::where('section_id', $section->id)->first();
        $this->assertNotNull($createdContent);

        $savedPayload = $createdContent->payload;

        // No debe contener <script>, onerror ni javascript:
        $this->assertStringNotContainsString('<script>', $savedPayload['headline']);
        $this->assertStringNotContainsString('onerror', $savedPayload['body']);
        $this->assertStringNotContainsString('javascript:', $savedPayload['body']);

        // Debe conservar el texto legítimo
        $this->assertStringContainsString('Noticia Importante', $savedPayload['headline']);
        $this->assertStringContainsString('Texto legítimo', $savedPayload['body']);
    }

    public function test_can_reorder_sections(): void
    {
        $sec1 = Section::create([
            'page_id' => $this->page->id,
            'type' => 'banner',
            'layout' => '100',
            'title' => 'Primero',
            'order' => 1,
        ]);

        $sec2 = Section::create([
            'page_id' => $this->page->id,
            'type' => 'news',
            'layout' => '100',
            'title' => 'Segundo',
            'order' => 2,
        ]);

        // Invertir orden
        $reorderPayload = [
            'sections' => [
                ['id' => $sec1->id, 'order' => 2],
                ['id' => $sec2->id, 'order' => 1],
            ],
        ];

        $response = $this->withHeader('Authorization', 'Bearer ' . $this->editorToken)
            ->postJson("/api/admin/pages/{$this->page->id}/sections/reorder", $reorderPayload);

        $response->assertStatus(200);

        $this->assertEquals(2, $sec1->fresh()->order);
        $this->assertEquals(1, $sec2->fresh()->order);
    }

    public function test_public_page_includes_visible_sections_and_contents_in_order(): void
    {
        // Sección visible (order: 1)
        $visibleSection = Section::create([
            'page_id' => $this->page->id,
            'type' => 'banner',
            'layout' => '100',
            'title' => 'Sección Visible 1',
            'order' => 1,
            'is_visible' => true,
        ]);

        SectionContent::create([
            'section_id' => $visibleSection->id,
            'content_type' => 'text',
            'payload' => ['headline' => 'Bienvenido al Portal Oficial'],
            'order' => 1,
        ]);

        // Sección oculta (is_visible: false)
        Section::create([
            'page_id' => $this->page->id,
            'type' => 'news',
            'layout' => '100',
            'title' => 'Sección Oculta',
            'order' => 2,
            'is_visible' => false,
        ]);

        $response = $this->getJson("/api/public/pages/{$this->page->slug}");

        $response->assertStatus(200);

        $sections = $response->json('data.sections');
        // Solo debe incluir 1 sección (la visible)
        $this->assertCount(1, $sections);
        $this->assertEquals('Sección Visible 1', $sections[0]['title']);
        $this->assertEquals('Bienvenido al Portal Oficial', $sections[0]['section_contents'][0]['payload']['headline']);
    }

    public function test_section_soft_delete_preserves_database_record(): void
    {
        $section = Section::create([
            'page_id' => $this->page->id,
            'type' => 'banner',
            'layout' => '100',
            'title' => 'Sección a borrar',
            'order' => 1,
        ]);

        $sectionId = $section->id;

        $response = $this->withHeader('Authorization', 'Bearer ' . $this->editorToken)
            ->deleteJson("/api/admin/sections/{$sectionId}");

        $response->assertStatus(200);

        $this->assertNull(Section::find($sectionId));
        $this->assertNotNull(Section::withTrashed()->find($sectionId)->deleted_at);

        $this->assertDatabaseHas('audit_logs', [
            'action' => 'section.deleted',
            'model_id' => $sectionId,
        ]);
    }
}
