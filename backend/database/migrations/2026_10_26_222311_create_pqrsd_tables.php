<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        // 1. PQRSD (Peticiones, Quejas, Reclamos, Sugerencias y Denuncias)
        Schema::create('pqrsd', function (Blueprint $table) {
            $table->id();
            $table->string('filing_number', 50)->unique()->comment('Número de radicado oficial PMP-YYYYMMDD-XXXX');
            $table->string('security_hash', 64)->index()->comment('Token de seguridad para consulta del ciudadano');
            $table->enum('applicant_type', ['natural', 'juridica', 'anonimo'])->default('natural');
            $table->enum('id_type', ['CC', 'CE', 'TI', 'PASAPORTE', 'NIT', 'OTRO'])->nullable();
            $table->string('id_number', 50)->nullable();
            $table->string('first_name', 100)->nullable();
            $table->string('last_name', 100)->nullable();
            $table->string('company_name', 150)->nullable();
            $table->string('email', 150)->nullable();
            $table->string('phone', 50)->nullable();
            $table->string('address', 255)->nullable();
            $table->enum('pqrsd_type', ['peticion', 'queja', 'reclamo', 'sugerencia', 'denuncia']);
            $table->string('subject', 255);
            $table->text('description');
            $table->string('attached_file_path', 500)->nullable();
            $table->timestamp('data_consent_at')->nullable()->comment('Fecha en que el ciudadano autorizó el tratamiento de datos (Ley 1581)');
            $table->enum('status', ['radicado', 'en_tramite', 'respondido', 'archivado'])->default('radicado')->index();
            $table->text('response_notes')->nullable();
            $table->timestamp('responded_at')->nullable();
            $table->timestamps();
            $table->softDeletes();
        });

        // 2. Historial y trazabilidad de PQRSD
        Schema::create('pqrsd_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('pqrsd_id')->constrained('pqrsd')->onDelete('cascade');
            $table->foreignId('user_id')->nullable()->constrained('users')->onDelete('set null');
            $table->string('action', 100);
            $table->string('previous_status', 50)->nullable();
            $table->string('new_status', 50);
            $table->text('notes')->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->index(['pqrsd_id', 'created_at']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('pqrsd_logs');
        Schema::dropIfExists('pqrsd');
    }
};
