<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Tipos de sección previos a esta migración.
     */
    private const PREVIOUS_TYPES = ['banner', 'text_image', 'news', 'links_cards', 'contact_pqrsd', 'documents', 'logos_carousel'];

    private const SLUG = 'normatividad';

    private const MENU_TITLE = 'Normatividad y Resoluciones';

    private const OLD_MENU_URL = '/transparencia#normatividad';

    private const NEW_MENU_URL = '/transparencia/normatividad';

    /**
     * Convierte «Normatividad y Resoluciones» en una página administrable del CMS.
     *
     * Agrega el tipo de sección «documents_catalog» (repositorio con búsqueda,
     * filtro por año y vigencia y paginación sobre todos los documentos cargados
     * en Admin > Documentos), crea la página con slug «normatividad» y enlaza a
     * ella el ítem del menú principal que antes apuntaba a un ancla de Transparencia.
     *
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     */
    public function up(): void
    {
        $this->setSectionTypes([...self::PREVIOUS_TYPES, 'documents_catalog']);

        $pageId = DB::table('pages')->where('slug', self::SLUG)->value('id');

        if (! $pageId) {
            $adminId = DB::table('users')->where('email', 'admin@personeria-pacho.gov.co')->value('id')
                ?? DB::table('users')->orderBy('id')->value('id');

            // Sin usuarios aún (instalación vacía) no se puede registrar el autor de la página.
            if (! $adminId) {
                return;
            }

            $now = now();
            $pageId = DB::table('pages')->insertGetId([
                'title' => 'Normatividad y Resoluciones',
                'slug' => self::SLUG,
                'summary' => 'Repositorio oficial de actos administrativos · Art. 9 Ley 1712 de 2014',
                'status' => 'published',
                'order' => (int) DB::table('pages')->max('order') + 1,
                'meta_title' => 'Normatividad y Resoluciones',
                'meta_description' => 'Consulte resoluciones, circulares, acuerdos y demás actos administrativos expedidos por la Personería Municipal.',
                'published_at' => $now,
                'created_by' => $adminId,
                'created_at' => $now,
                'updated_at' => $now,
            ]);

        }

        // Si la página ya existía (p. ej. creada desde Admin > Páginas), se le agrega el
        // repositorio al final sin tocar las secciones que ya tenga.
        $hasCatalog = DB::table('sections')
            ->where('page_id', $pageId)
            ->where('type', 'documents_catalog')
            ->whereNull('deleted_at')
            ->exists();

        if (! $hasCatalog) {
            DB::table('sections')->insert([
                'page_id' => $pageId,
                'type' => 'documents_catalog',
                'layout' => '50_50',
                'title' => null,
                'order' => (int) DB::table('sections')->where('page_id', $pageId)->max('order') + 1,
                'is_visible' => true,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }

        // Solo se toca el ítem si conserva la URL original (no lo editó un administrador).
        DB::table('menu_items')
            ->where('title', self::MENU_TITLE)
            ->where('url', self::OLD_MENU_URL)
            ->update(['url' => self::NEW_MENU_URL, 'page_id' => $pageId, 'updated_at' => now()]);
    }

    /**
     * Revierte la página, el enlace del menú y el tipo de sección.
     */
    public function down(): void
    {
        DB::table('menu_items')
            ->where('title', self::MENU_TITLE)
            ->where('url', self::NEW_MENU_URL)
            ->update(['url' => self::OLD_MENU_URL, 'page_id' => null, 'updated_at' => now()]);

        // El enum no puede reducirse mientras queden secciones de este tipo.
        DB::table('sections')->where('type', 'documents_catalog')->delete();

        // La página solo se elimina si quedó vacía, para no borrar contenido de un administrador.
        $pageId = DB::table('pages')->where('slug', self::SLUG)->value('id');
        if ($pageId && ! DB::table('sections')->where('page_id', $pageId)->exists()) {
            DB::table('documents')->where('page_id', $pageId)->update(['page_id' => null]);
            DB::table('menu_items')->where('page_id', $pageId)->update(['page_id' => null]);
            DB::table('pages')->where('id', $pageId)->delete();
        }
        $this->setSectionTypes(self::PREVIOUS_TYPES);
    }

    /**
     * @param array<int, string> $types
     */
    private function setSectionTypes(array $types): void
    {
        if (! in_array(DB::getDriverName(), ['mysql', 'mariadb'], true)) {
            return;
        }

        $list = implode(',', array_map(fn ($t) => "'{$t}'", $types));
        DB::statement("ALTER TABLE sections MODIFY type ENUM({$list}) NOT NULL");
    }
};
