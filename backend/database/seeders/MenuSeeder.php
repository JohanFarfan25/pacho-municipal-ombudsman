<?php

namespace Database\Seeders;

use App\Models\Menu;
use App\Models\MenuItem;
use Illuminate\Database\Seeder;

class MenuSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        // El menú principal (main_header) lo crea la migración
        // create_menus_tables. Aquí solo el menú de pie de página, configurable.
        // Menú Footer
        $footerMenu = Menu::firstOrCreate(
            ['code' => 'footer_links'],
            ['name' => 'Enlaces Pie de Página', 'description' => 'Políticas y enlaces legales al pie del portal']
        );

        $footerItems = [
            ['title' => 'Términos y Condiciones', 'url' => '/terminos-y-condiciones', 'order' => 1],
            ['title' => 'Política de Privacidad y Tratamiento de Datos', 'url' => '/politica-privacidad', 'order' => 2],
            ['title' => 'Mapa del Sitio XML', 'url' => '/sitemap.xml', 'order' => 3],
        ];

        foreach ($footerItems as $fItem) {
            MenuItem::firstOrCreate(
                ['menu_id' => $footerMenu->id, 'parent_id' => null, 'title' => $fItem['title']],
                $fItem
            );
        }
    }
}
