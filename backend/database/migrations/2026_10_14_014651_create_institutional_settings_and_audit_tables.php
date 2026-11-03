<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Configuración institucional base. Los textos del pie de página
     * (Footer.tsx) salen de aquí; las redes sociales sin URL no se muestran.
     * logo_url y favicon_url en null usan el escudo y el favicon del frontend.
     */
    private const DEFAULT_SETTINGS = [
        'entity_name' => 'Personería Municipal de Pacho, Cundinamarca',
        'entity_display_name' => 'Personería Municipal de Pacho',
        'entity_short_name' => 'Personería de Pacho',
        'entity_nit' => '899.999.314-1',
        'entity_tagline' => 'Vigilancia Administrativa, Derechos Humanos e Inclusión Social',
        'logo_url' => null,
        'logo_alt_text' => 'Escudo de la Personería Municipal de Pacho',
        'favicon_url' => null,
        'entity_description' =>'Órgano de control del Ministerio Público en el Municipio de Pacho, Cundinamarca. Garante de los Derechos Humanos, la moralidad administrativa y el interés colectivo.',
        'personero_name' => 'Randy Steven Ortiz Almanza',
        'personero_title' => 'Personero Municipal',
        'address' => 'Carrera 16 # 7-29, Palacio Municipal, Pacho, Cundinamarca',
        'municipality' => 'Pacho, Cundinamarca - Colombia',
        'postal_code' => '254001',
        'phone' => '(+57) 310 000 0000',
        'email_contact' => 'quejas.denuncias@personeria-pacho.gov.co',
        'email_notifications' => 'notificacionesjudiciales@personeria-pacho.gov.co',
        'phone_switchboard' => '601 3132307015',
        'phone_mobile' => '3132307015',
        'phone_toll_free' => '3132307015',
        'phone_anticorruption' => '3132307015',
        'office_hours' => "Lunes: 8:00 a.m. a 1:00 p.m.\nMartes a Viernes: 8:00 a.m. a 12:30 m. y 2:00 p.m. a 5:00 p.m.\nSábados: 8:00 a.m. a 1:00 p.m.",
        'facebook_url' => 'https://facebook.com/PersoneriaMunicipalDePacho',
        'instagram_url' => 'https://instagram.com/PersoneriaMunicipalDePacho',
        'x_url' => null,
        'youtube_url' => null,
        'tiktok_url' => null,
        'official_domain' => 'https://personeria-pacho.gov.co',
        'open_data_portal_url' => 'https://www.datos.gov.co/',
        'visual_identity_resolution' => 'Resolución 017 de 2024 - Personería Municipal de Pacho',
        'resolution_badge' => 'Resolución 017 de 2024',
        'compliance_text' => 'Cumplimiento normativo Resolución 1519 de 2020 MinTIC · Accesibilidad WCAG 2.1 AA',
        'primary_color' => '#006837',
        'gov_co_color' => '#004884',
        'accent_color' => '#D4AF37',
        'font_family' => 'Inter, Segoe UI, sans-serif',
    ];

    /**
     * Run the migrations.
     */
    public function up(): void
    {
        // 1. Configuración Institucional e Identidad Visual (Res 017 de 2024)
        Schema::create('institutional_settings', function (Blueprint $table) {
            $table->id();
            $table->string('key', 100)->unique();
            $table->text('value')->nullable();
            $table->timestamps();
        });

        // Valores iniciales: el funcionario decide luego si los actualiza
        // desde Admin > Configuración institucional o los deja así.
        $now = now();
        DB::table('institutional_settings')->insert(array_map(
            fn (string $key, ?string $value) => ['key' => $key, 'value' => $value, 'created_at' => $now, 'updated_at' => $now],
            array_keys(self::DEFAULT_SETTINGS),
            self::DEFAULT_SETTINGS
        ));

        // 2. Registro de Auditoría (Anexo 3 de Seguridad - Res 1519)
        Schema::create('audit_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained('users')->onDelete('set null');
            $table->string('action', 100);
            $table->string('model_type', 150);
            $table->unsignedBigInteger('model_id')->nullable();
            $table->string('ip_address', 45)->nullable();
            $table->text('user_agent')->nullable();
            $table->json('old_values')->nullable();
            $table->json('new_values')->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->index(['model_type', 'model_id']);
            $table->index(['user_id', 'created_at']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('audit_logs');
        Schema::dropIfExists('institutional_settings');
    }
};