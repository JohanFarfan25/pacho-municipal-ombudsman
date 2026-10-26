<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Módulo global de logos/iconos enlazados: se configura una sola vez y se
// pinta siempre antes del Footer en todas las páginas públicas (ver
// FooterLogosModule.tsx), a diferencia de la sección "logos_carousel" del
// constructor de páginas, que sigue disponible por si se necesita repetir
// el mismo carrusel dentro del cuerpo de una página puntual.
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('footer_logos', function (Blueprint $table) {
            $table->id();
            $table->string('title');
            $table->string('link_url');
            $table->string('image_url');
            $table->foreignId('media_id')->nullable()->constrained('media')->nullOnDelete();
            $table->unsignedInteger('order')->default(0);
            $table->boolean('is_visible')->default(true);
            $table->timestamps();
            $table->softDeletes();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('footer_logos');
    }
};
