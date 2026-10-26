<?php

namespace Tests\Feature;

use App\Models\Document;
use App\Models\Page;
use App\Models\Pqrsd;
use App\Models\Section;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SoftDeletesComplianceTest extends TestCase
{
    use RefreshDatabase;
    /**
     * Verificar que el borrado lógico funciona conforme al Art. 5 de la Resolución 1519 de 2020.
     * La información no se elimina físicamente de la base de datos.
     */
    public function test_page_is_soft_deleted_and_retained_in_database(): void
    {
        $user = User::first() ?? User::factory()->create();

        $page = Page::create([
            'title' => 'Página de Prueba Legal',
            'slug' => 'pagina-prueba-legal',
            'summary' => 'Prueba de cumplimiento normativo de retención',
            'status' => 'published',
            'order' => 10,
            'created_by' => $user->id,
        ]);

        $pageId = $page->id;
        $page->delete();

        // No debe aparecer en consultas normales
        $this->assertNull(Page::find($pageId));

        // Debe existir en la base de datos con withTrashed()
        $deletedPage = Page::withTrashed()->find($pageId);
        $this->assertNotNull($deletedPage);
        $this->assertNotNull($deletedPage->deleted_at);

        // Verificar existencia en la tabla
        $this->assertDatabaseHas('pages', [
            'id' => $pageId,
            'slug' => 'pagina-prueba-legal',
        ]);
    }

    public function test_document_and_pqrsd_are_soft_deleted(): void
    {
        $user = User::first() ?? User::factory()->create();

        $doc = Document::create([
            'title' => 'Resolución 001',
            'description' => 'Documento de prueba',
            'file_path' => 'documents/test.pdf',
            'file_format' => 'pdf',
            'file_size' => 1024,
            'norm_type' => 'Resolución',
            'validity' => 'vigente',
            'uploaded_by' => $user->id,
        ]);

        $docId = $doc->id;
        $doc->delete();

        $this->assertNull(Document::find($docId));
        $this->assertNotNull(Document::withTrashed()->find($docId)?->deleted_at);

        $pqrsd = Pqrsd::create([
            'filing_number' => 'PMP-TEST-0001',
            'security_hash' => hash('sha256', 'PMP-TEST-0001' . 'secret'),
            'applicant_type' => 'natural',
            'id_type' => 'CC',
            'id_number' => '12345678',
            'first_name' => 'Juan',
            'last_name' => 'Pérez',
            'email' => 'juan@example.com',
            'pqrsd_type' => 'peticion',
            'subject' => 'Solicitud de Información',
            'description' => 'Solicito información pública institucional.',
            'status' => 'radicado',
        ]);

        $pqrsdId = $pqrsd->id;
        $pqrsd->delete();

        $this->assertNull(Pqrsd::find($pqrsdId));
        $this->assertNotNull(Pqrsd::withTrashed()->find($pqrsdId)?->deleted_at);
    }
}
