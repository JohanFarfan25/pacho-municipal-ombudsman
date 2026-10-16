<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        /**
         * Tabla: menus
         * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
         */
        Schema::create('menus', function (Blueprint $table) {
            $table->id();
            $table->string('name', 100);
            $table->string('code', 50)->unique()->comment('Identificador de menú ej: main_header, footer');
            $table->string('description', 255)->nullable();
            $table->timestamps();
        });

        /**
         * Tabla: menu_items de Menú (Hasta 2 niveles)
         * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
         */
        Schema::create('menu_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('menu_id')->constrained('menus')->onDelete('cascade');
            $table->foreignId('parent_id')->nullable()->constrained('menu_items')->onDelete('cascade');
            $table->string('title', 150);
            $table->string('url', 500);
            $table->foreignId('page_id')->nullable()->constrained('pages')->onDelete('set null');
            $table->enum('target', ['_self', '_blank'])->default('_self');
            $table->unsignedInteger('order')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->index(['menu_id', 'parent_id', 'order']);
        });

        $this->seedMainMenu();
    }

    /**
     * Menú principal (Navbar y mapa del sitio lo consultan por el código
     * main_header). Estructura según el Anexo 2 de la Res. MinTIC 1519 de
     * 2020; los ítems se editan luego desde Admin > Menús.
     * 
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     */
    private function seedMainMenu(): void
    {
        $now = now();
        $menuId = DB::table('menus')->insertGetId([
            'name' => 'Menú Principal Institucional',
            'code' => 'main_header',
            'description' => 'Estructura superior de navegación según Anexo 2 Res. 1519',
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        $items = [
            ['title' => 'Inicio', 'url' => '/'],
            ['title' => 'Nuestra Entidad', 'url' => '/institucional/nuestra-entidad', 'children' => [
                ['title' => 'Misión, Visión y Funciones', 'url' => '/institucional/nuestra-entidad#funciones'],
                ['title' => 'Despacho del Personero', 'url' => '/institucional/nuestra-entidad#despacho'],
                ['title' => 'Manual de Identidad Visual', 'url' => '/institucional/nuestra-entidad#identidad'],
            ]],
            ['title' => 'Transparencia', 'url' => '/transparencia', 'page' => 'transparencia', 'children' => [
                ['title' => 'Estructura Orgánica y Talento Humano', 'url' => '/transparencia#estructura'],
                ['title' => 'Normatividad y Resoluciones', 'url' => '/transparencia#normatividad'],
                ['title' => 'Presupuesto y Gestión', 'url' => '/transparencia#presupuesto'],
            ]],
            ['title' => 'Atención Ciudadana', 'url' => '/atencion-ciudadana', 'page' => 'atencion-ciudadana', 'children' => [
                ['title' => 'Radicar PQRSD', 'url' => '/pqrsd'],
                ['title' => 'Consultar Estado de Radicado', 'url' => '/pqrsd/consulta'],
                ['title' => 'Canales y Horarios de Atención', 'url' => '/atencion-ciudadana'],
            ]],
            ['title' => 'Participa', 'url' => '/pqrsd'],
            ['title' => 'Noticias', 'url' => '/noticias', 'page' => 'noticias'],
            ['title' => 'Datos Abiertos', 'url' => '/datos-abiertos', 'page' => 'datos-abiertos'],
        ];

        $pageIds = DB::table('pages')->pluck('id', 'slug');
        $row = fn(array $item, int $order, ?int $parentId) => [
            'menu_id' => $menuId,
            'parent_id' => $parentId,
            'title' => $item['title'],
            'url' => $item['url'],
            'page_id' => isset($item['page']) ? ($pageIds[$item['page']] ?? null) : null,
            'target' => '_self',
            'order' => $order,
            'is_active' => true,
            'created_at' => $now,
            'updated_at' => $now,
        ];

        foreach ($items as $index => $item) {
            $parentId = DB::table('menu_items')->insertGetId($row($item, $index + 1, null));
            foreach ($item['children'] ?? [] as $childIndex => $child) {
                DB::table('menu_items')->insert($row($child, $childIndex + 1, $parentId));
            }
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('menu_items');
        Schema::dropIfExists('menus');
    }
};
