<?php

namespace Tests\Feature;

use App\Models\Pqrsd;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class PqrsdManagementTest extends TestCase
{
    use RefreshDatabase;

    protected User $officer;
    protected string $officerToken;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');

        $this->officer = User::create([
            'name' => 'Secretaría General Pacho',
            'email' => 'secretaria@personeria-pacho.gov.co',
            'password' => Hash::make('Password123*'),
            'is_active' => true,
        ]);
        $this->officer->assignRole('Editor');
        $this->officerToken = $this->officer->createToken('officer-token')->plainTextToken;
    }

    public function test_citizen_can_file_pqrsd_as_natural_person(): void
    {
        $payload = [
            'applicant_type' => 'natural',
            'id_type' => 'CC',
            'id_number' => '1023456789',
            'first_name' => 'María',
            'last_name' => 'Gómez',
            'email' => 'maria.gomez@example.com',
            'phone' => '3101234567',
            'address' => 'Vereda Pajonales, Pacho, Cundinamarca',
            'pqrsd_type' => 'peticion',
            'data_consent' => '1',
            'subject' => 'Solicitud de acompañamiento en veeduría ciudadana',
            'description' => 'Solicito formalmente a la Personería Municipal acompañamiento preventivo para la veeduría del acueducto veredal.',
        ];

        $response = $this->postJson('/api/public/pqrsd', $payload);

        $response->assertStatus(201)
            ->assertJsonStructure([
                'message',
                'constancia' => [
                    'filing_number',
                    'security_hash',
                    'filing_date',
                    'pqrsd_type',
                    'subject',
                    'applicant_name',
                    'status',
                    'legal_response_terms',
                ],
            ]);

        $filingNumber = $response->json('constancia.filing_number');
        $currentYear = date('Y');
        $this->assertStringStartsWith("PMP-{$currentYear}-", $filingNumber);
        $this->assertEquals(64, strlen($response->json('constancia.security_hash')));

        // Comprobar registro en BD
        $pqrsd = Pqrsd::where('filing_number', $filingNumber)->first();
        $this->assertNotNull($pqrsd);
        $this->assertEquals('radicado', $pqrsd->status);

        // Comprobar log inicial en pqrsd_logs
        $this->assertDatabaseHas('pqrsd_logs', [
            'pqrsd_id' => $pqrsd->id,
            'action' => 'radicado_creado',
            'new_status' => 'radicado',
        ]);
    }

    public function test_citizen_can_file_pqrsd_as_anonymous(): void
    {
        $payload = [
            'applicant_type' => 'anonimo',
            'pqrsd_type' => 'denuncia',
            'data_consent' => '1',
            'subject' => 'Denuncia por presunta irregularidad en espacio público',
            'description' => 'Pongo en conocimiento de la Personería la presunta ocupación indebida de una ronda de quebrada en el municipio.',
        ];

        $response = $this->postJson('/api/public/pqrsd', $payload);

        $response->assertStatus(201);
        $this->assertEquals('Anónimo', $response->json('constancia.applicant_name'));
        $this->assertEquals('denuncia', $response->json('constancia.pqrsd_type'));
    }

    public function test_juridica_filing_requires_company_and_nit(): void
    {
        $payload = [
            'applicant_type' => 'juridica',
            'pqrsd_type' => 'peticion',
            'data_consent' => '1',
            'subject' => 'Solicitud empresarial',
            'description' => 'Petición de información pública de la empresa.',
            // Faltan company_name, id_number y email
        ];

        $response = $this->postJson('/api/public/pqrsd', $payload);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['company_name', 'id_number', 'email']);
    }

    public function test_spam_honeypot_detection_rejects_submission(): void
    {
        $payload = [
            'applicant_type' => 'natural',
            'id_type' => 'CC',
            'id_number' => '12345678',
            'first_name' => 'Spam',
            'last_name' => 'Bot',
            'email' => 'bot@spam.com',
            'pqrsd_type' => 'peticion',
            'data_consent' => '1',
            'subject' => 'Buy meds',
            'description' => 'Automated spam message',
            'website_hp' => 'http://spam-link.com', // Campo trampa completado
        ];

        $response = $this->postJson('/api/public/pqrsd', $payload);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['spam']);
    }

    public function test_public_query_with_security_hash(): void
    {
        $file = UploadedFile::fake()->create('soporte.pdf', 500, 'application/pdf');

        $filingResponse = $this->postJson('/api/public/pqrsd', [
            'applicant_type' => 'natural',
            'id_type' => 'CC',
            'id_number' => '98765432',
            'first_name' => 'Andrés',
            'last_name' => 'Morales',
            'email' => 'andres@example.com',
            'pqrsd_type' => 'queja',
            'data_consent' => '1',
            'subject' => 'Queja por deficiencia en atención',
            'description' => 'Detalle de la queja ciudadana.',
            'attached_file' => $file,
        ]);

        $filingNumber = $filingResponse->json('constancia.filing_number');
        $securityHash = $filingResponse->json('constancia.security_hash');

        // 1. Consulta exitosa con hash correcto
        $querySuccess = $this->postJson('/api/public/pqrsd/query', [
            'filing_number' => $filingNumber,
            'security_hash' => $securityHash,
        ]);

        $querySuccess->assertStatus(200)
            ->assertJson([
                'filing_number' => $filingNumber,
                'status' => 'radicado',
                'pqrsd_type' => 'queja',
            ]);

        // 2. Consulta rechazada con hash incorrecto
        $queryFail = $this->postJson('/api/public/pqrsd/query', [
            'filing_number' => $filingNumber,
            'security_hash' => str_repeat('f', 64),
        ]);

        $queryFail->assertStatus(403);
    }

    public function test_public_query_with_id_number(): void
    {
        $filingResponse = $this->postJson('/api/public/pqrsd', [
            'applicant_type' => 'natural',
            'id_type' => 'CC',
            'id_number' => '52111222',
            'first_name' => 'Lucía',
            'last_name' => 'Herrera',
            'email' => 'lucia@example.com',
            'pqrsd_type' => 'sugerencia',
            'data_consent' => '1',
            'subject' => 'Sugerencia de ampliación de horarios',
            'description' => 'Sugerimos extender los horarios de atención al ciudadano.',
        ]);

        $filingNumber = $filingResponse->json('constancia.filing_number');

        $queryResponse = $this->postJson('/api/public/pqrsd/query', [
            'filing_number' => $filingNumber,
            'id_number' => '52111222',
        ]);

        $queryResponse->assertStatus(200)
            ->assertJson([
                'filing_number' => $filingNumber,
                'status' => 'radicado',
            ]);
    }

    public function test_admin_can_update_pqrsd_status_and_response_with_traceability_logs(): void
    {
        $pqrsd = Pqrsd::create([
            'filing_number' => 'PMP-2026-9999',
            'security_hash' => hash('sha256', 'test-hash-secret'),
            'applicant_type' => 'natural',
            'id_type' => 'CC',
            'id_number' => '12345',
            'first_name' => 'Juan',
            'last_name' => 'Pérez',
            'email' => 'juan@test.com',
            'pqrsd_type' => 'peticion',
            'subject' => 'Petición en trámite',
            'description' => 'Descripción de la petición.',
            'status' => 'radicado',
        ]);

        // 1. Pasar a 'en_tramite'
        $responseTramite = $this->withHeader('Authorization', 'Bearer ' . $this->officerToken)
            ->patchJson("/api/admin/pqrsd/{$pqrsd->id}/status", [
                'status' => 'en_tramite',
                'notes' => 'Asignado a la abogada sustanciadora para proyectar respuesta.',
            ]);

        $responseTramite->assertStatus(200);
        $this->assertEquals('en_tramite', $pqrsd->fresh()->status);

        // 2. Pasar a 'respondido' con notas oficiales
        $responseRespondido = $this->withHeader('Authorization', 'Bearer ' . $this->officerToken)
            ->patchJson("/api/admin/pqrsd/{$pqrsd->id}/status", [
                'status' => 'respondido',
                'response_notes' => 'Se remite respuesta mediante Oficio No. PMP-OFI-2026-045 al correo del solicitante.',
            ]);

        $responseRespondido->assertStatus(200);
        $freshPqrsd = $pqrsd->fresh();
        $this->assertEquals('respondido', $freshPqrsd->status);
        $this->assertNotNull($freshPqrsd->responded_at);

        // Verificar que existen 2 logs registrados
        $this->assertCount(2, $freshPqrsd->logs);

        // Verificar auditoría
        $this->assertDatabaseHas('audit_logs', [
            'action' => 'pqrsd.status_updated',
            'model_id' => $pqrsd->id,
        ]);
    }

    public function test_pqrsd_soft_delete_preserves_database_record(): void
    {
        $pqrsd = Pqrsd::create([
            'filing_number' => 'PMP-2026-8888',
            'security_hash' => hash('sha256', 'hash-test'),
            'applicant_type' => 'anonimo',
            'pqrsd_type' => 'sugerencia',
            'subject' => 'Para archivar',
            'description' => 'Test de retención documental',
            'status' => 'archivado',
        ]);

        $pqrsdId = $pqrsd->id;

        $response = $this->withHeader('Authorization', 'Bearer ' . $this->officerToken)
            ->deleteJson("/api/admin/pqrsd/{$pqrsdId}");

        $response->assertStatus(200);

        $this->assertNull(Pqrsd::find($pqrsdId));
        $this->assertNotNull(Pqrsd::withTrashed()->find($pqrsdId)->deleted_at);

        $this->assertDatabaseHas('audit_logs', [
            'action' => 'pqrsd.deleted',
            'model_id' => $pqrsdId,
        ]);
    }
}
