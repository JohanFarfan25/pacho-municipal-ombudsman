<?php

namespace Tests\Feature;

use App\Models\Media;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class MediaManagementTest extends TestCase
{
    use RefreshDatabase;

    protected User $editor;
    protected string $editorToken;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('public');

        $this->editor = User::create([
            'name' => 'Editor Multimedia',
            'email' => 'media@personeria-pacho.gov.co',
            'password' => Hash::make('Password123*'),
            'is_active' => true,
        ]);
        $this->editor->assignRole('Editor');
        $this->editorToken = $this->editor->createToken('media-token')->plainTextToken;
    }

    public function test_upload_media_fails_without_alt_text_for_wcag_compliance(): void
    {
        $file = UploadedFile::fake()->image('fachada_personeria.jpg', 800, 600);

        $response = $this->withHeader('Authorization', 'Bearer ' . $this->editorToken)
            ->postJson('/api/admin/media', [
                'file' => $file,
                // Falta alt_text obligatorio
            ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['alt_text']);
    }

    public function test_upload_media_successful_with_alt_text_and_public_url(): void
    {
        $file = UploadedFile::fake()->image('escudo_pacho.png', 400, 400);

        $response = $this->withHeader('Authorization', 'Bearer ' . $this->editorToken)
            ->postJson('/api/admin/media', [
                'file' => $file,
                'alt_text' => 'Escudo heráldico oficial del Municipio de Pacho, Cundinamarca',
            ]);

        $response->assertStatus(201)
            ->assertJson([
                'message' => 'Medio visual subido exitosamente.',
                'data' => [
                    'original_name' => 'escudo_pacho.png',
                    'alt_text' => 'Escudo heráldico oficial del Municipio de Pacho, Cundinamarca',
                ],
            ]);

        $media = Media::where('original_name', 'escudo_pacho.png')->first();
        $this->assertNotNull($media);
        $this->assertNotEmpty($media->url);

        // Comprobar existencia en el disco simulado
        Storage::disk('public')->assertExists($media->disk_path);

        // Comprobar auditoría
        $this->assertDatabaseHas('audit_logs', [
            'action' => 'media.uploaded',
            'model_id' => $media->id,
        ]);
    }

    public function test_update_alt_text_of_media(): void
    {
        $media = Media::create([
            'filename' => 'evento.jpg',
            'original_name' => 'evento.jpg',
            'disk_path' => 'media/evento.jpg',
            'mime_type' => 'image/jpeg',
            'file_size' => 2048,
            'alt_text' => 'Descripción inicial',
            'uploaded_by' => $this->editor->id,
        ]);

        $response = $this->withHeader('Authorization', 'Bearer ' . $this->editorToken)
            ->putJson("/api/admin/media/{$media->id}", [
                'alt_text' => 'Audiencia pública de rendición de cuentas vigencia 2025 en el auditorio municipal',
            ]);

        $response->assertStatus(200);

        $this->assertEquals(
            'Audiencia pública de rendición de cuentas vigencia 2025 en el auditorio municipal',
            $media->fresh()->alt_text
        );
    }

    public function test_media_soft_delete_preserves_database_record(): void
    {
        $media = Media::create([
            'filename' => 'foto_antigua.jpg',
            'original_name' => 'foto_antigua.jpg',
            'disk_path' => 'media/foto_antigua.jpg',
            'mime_type' => 'image/jpeg',
            'file_size' => 1024,
            'alt_text' => 'Foto antigua archivada',
            'uploaded_by' => $this->editor->id,
        ]);

        $mediaId = $media->id;

        $response = $this->withHeader('Authorization', 'Bearer ' . $this->editorToken)
            ->deleteJson("/api/admin/media/{$mediaId}");

        $response->assertStatus(200);

        $this->assertNull(Media::find($mediaId));
        $this->assertNotNull(Media::withTrashed()->find($mediaId)->deleted_at);

        $this->assertDatabaseHas('audit_logs', [
            'action' => 'media.deleted',
            'model_id' => $mediaId,
        ]);
    }
}
