<?php

namespace Tests\Feature;

use App\Models\Document;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class DocumentManagementTest extends TestCase
{
    use RefreshDatabase;

    protected User $editor;
    protected string $editorToken;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('public');

        $this->editor = User::create([
            'name' => 'Editor Normativo',
            'email' => 'normas@personeria-pacho.gov.co',
            'password' => Hash::make('Password123*'),
            'is_active' => true,
        ]);
        $this->editor->assignRole('Editor');
        $this->editorToken = $this->editor->createToken('normas-token')->plainTextToken;
    }

    public function test_upload_document_successful_with_normative_metadata(): void
    {
        $file = UploadedFile::fake()->create('resolucion_017_2024.pdf', 1024, 'application/pdf');

        $payload = [
            'title' => 'Resolución 017 de 2024',
            'description' => 'Por la cual se adopta el Manual de Identidad Visual y lineamientos web de la Personería de Pacho.',
            'file' => $file,
            'norm_type' => 'Resolución',
            'expedition_date' => '2024-03-15',
            'publication_date' => '2024-03-16',
            'validity' => 'vigente',
        ];

        $response = $this->withHeader('Authorization', 'Bearer ' . $this->editorToken)
            ->postJson('/api/admin/documents', $payload);

        $response->assertStatus(201)
            ->assertJson([
                'message' => 'Documento oficial subido y registrado exitosamente.',
                'data' => [
                    'title' => 'Resolución 017 de 2024',
                    'norm_type' => 'Resolución',
                    'validity' => 'vigente',
                ],
            ]);

        $doc = Document::where('title', 'Resolución 017 de 2024')->first();
        $this->assertNotNull($doc);
        $this->assertNotEmpty($doc->download_url);
        Storage::disk('public')->assertExists($doc->file_path);

        $this->assertDatabaseHas('audit_logs', [
            'action' => 'document.uploaded',
            'model_id' => $doc->id,
        ]);
    }

    public function test_upload_legacy_excel_xls_document(): void
    {
        $file = UploadedFile::fake()->create('ejecucion_presupuestal_2022.xls', 256, 'application/vnd.ms-excel');

        $response = $this->withHeader('Authorization', 'Bearer ' . $this->editorToken)
            ->postJson('/api/admin/documents', [
                'title' => 'Ejecución presupuestal 2022',
                'file' => $file,
                'expedition_date' => '2022-06-30',
            ]);

        $response->assertStatus(201);
        $doc = Document::where('title', 'Ejecución presupuestal 2022')->first();
        $this->assertSame('xls', $doc->file_format);
        Storage::disk('public')->assertExists($doc->file_path);
    }

    public function test_upload_legacy_word_doc_document(): void
    {
        $file = UploadedFile::fake()->create('acuerdo_005_2019.doc', 256, 'application/msword');

        $response = $this->withHeader('Authorization', 'Bearer ' . $this->editorToken)
            ->postJson('/api/admin/documents', [
                'title' => 'Acuerdo 005 de 2019',
                'file' => $file,
            ]);

        $response->assertStatus(201);
        $this->assertSame('doc', Document::where('title', 'Acuerdo 005 de 2019')->value('file_format'));
    }

    public function test_replace_document_file_accepts_up_to_100_mb(): void
    {
        $document = Document::create([
            'title' => 'Manual de contratación',
            'file_path' => 'documents/manual.pdf',
            'file_format' => 'pdf',
            'file_size' => 1024,
            'uploaded_by' => $this->editor->id,
        ]);
        $headers = ['Authorization' => 'Bearer ' . $this->editorToken];

        // 50 MB: antes se rechazaba al editar (límite de 20 MB).
        $this->withHeaders($headers)
            ->post("/api/admin/documents/{$document->id}", [
                '_method' => 'PUT',
                'file' => UploadedFile::fake()->create('manual.doc', 50 * 1024, 'application/msword'),
            ], ['Accept' => 'application/json'])
            ->assertOk();
        $this->assertSame('doc', $document->fresh()->file_format);

        $this->withHeaders($headers)
            ->post("/api/admin/documents/{$document->id}", [
                '_method' => 'PUT',
                'file' => UploadedFile::fake()->create('manual.pdf', 101 * 1024, 'application/pdf'),
            ], ['Accept' => 'application/json'])
            ->assertStatus(422)
            ->assertJsonPath('errors.file.0', 'El archivo no debe superar los 100 MB.');
    }

    public function test_public_documents_filtering(): void
    {
        // 1. Documento vigente
        Document::create([
            'title' => 'Resolución Vigente 2025',
            'file_path' => 'documents/vigente.pdf',
            'file_format' => 'pdf',
            'file_size' => 1024,
            'norm_type' => 'Resolución',
            'validity' => 'vigente',
            'expedition_date' => '2025-01-10',
            'publication_date' => '2025-01-11',
            'uploaded_by' => $this->editor->id,
        ]);

        // 2. Documento derogado
        Document::create([
            'title' => 'Resolución Derogada 2020',
            'file_path' => 'documents/derogada.pdf',
            'file_format' => 'pdf',
            'file_size' => 1024,
            'norm_type' => 'Resolución',
            'validity' => 'derogada',
            'expedition_date' => '2020-01-10',
            'publication_date' => '2020-01-11',
            'uploaded_by' => $this->editor->id,
        ]);

        // 3. Circular
        Document::create([
            'title' => 'Circular Informativa 001',
            'file_path' => 'documents/circular.pdf',
            'file_format' => 'pdf',
            'file_size' => 512,
            'norm_type' => 'Circular',
            'validity' => 'vigente',
            'expedition_date' => '2025-02-01',
            'publication_date' => '2025-02-02',
            'uploaded_by' => $this->editor->id,
        ]);

        // Por defecto en público no se listan los derogados
        $responsePublic = $this->getJson('/api/public/documents');
        $responsePublic->assertStatus(200);
        $this->assertEquals(2, $responsePublic->json('total'));

        // El repositorio de Normatividad pide «todas» para mostrar también los derogados
        $responseAll = $this->getJson('/api/public/documents?validity=todas');
        $responseAll->assertStatus(200);
        $this->assertEquals(3, $responseAll->json('total'));

        // Filtrar por norm_type = Circular
        $responseCircular = $this->getJson('/api/public/documents?norm_type=Circular');
        $responseCircular->assertStatus(200);
        $this->assertEquals(1, $responseCircular->json('total'));
        $this->assertEquals('Circular Informativa 001', $responseCircular->json('data.0.title'));
    }

    public function test_document_soft_delete_preserves_database_record(): void
    {
        $doc = Document::create([
            'title' => 'Documento Temporal',
            'file_path' => 'documents/temp.pdf',
            'file_format' => 'pdf',
            'file_size' => 512,
            'norm_type' => 'Auto',
            'validity' => 'vigente',
            'uploaded_by' => $this->editor->id,
        ]);

        $docId = $doc->id;

        $response = $this->withHeader('Authorization', 'Bearer ' . $this->editorToken)
            ->deleteJson("/api/admin/documents/{$docId}");

        $response->assertStatus(200);

        $this->assertNull(Document::find($docId));
        $this->assertNotNull(Document::withTrashed()->find($docId)->deleted_at);

        $this->assertDatabaseHas('audit_logs', [
            'action' => 'document.deleted',
            'model_id' => $docId,
        ]);
    }
}
