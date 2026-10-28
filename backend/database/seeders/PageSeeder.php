<?php

namespace Database\Seeders;

use App\Models\Page;
use App\Models\Section;
use App\Models\SectionContent;
use App\Models\User;
use Illuminate\Database\Seeder;

class PageSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        // Las páginas obligatorias (Inicio, Datos Abiertos, Noticias,
        // Transparencia, Atención Ciudadana, Política de datos y Términos) las
        // crea la migración create_cms_content_tables. Este seeder agrega el
        // contenido de ejemplo solo si la página nunca ha tenido secciones, así
        // no revive lo que el funcionario eliminó.
        $admin = User::first();

        // 1. Página Principal (Inicio)
        $homePage = Page::withTrashed()->firstOrCreate(['slug' => 'inicio'], [
            'title' => 'Inicio - Personería Municipal de Pacho',
            'summary' => 'Portal oficial institucional de la Personería Municipal de Pacho, Cundinamarca.',
            'status' => 'published',
            'order' => 1,
            'meta_title' => 'Personería Municipal de Pacho | Defendiendo tus Derechos',
            'meta_description' => 'Sitio oficial de la Personería Municipal de Pacho, Cundinamarca. Veeduría, derechos humanos y atención ciudadana.',
            'published_at' => now(),
            'created_by' => $admin->id,
        ]);

        if (! Section::withTrashed()->where('page_id', $homePage->id)->exists()) {
            // Sección 1: Banner Principal
            $bannerSection = Section::create([
                'page_id' => $homePage->id,
                'type' => 'banner',
                'layout' => '100',
                'title' => 'Garante de tus derechos e inclusión en Pacho',
                'order' => 1,
                'is_visible' => true,
            ]);

            SectionContent::create([
                'section_id' => $bannerSection->id,
                'content_type' => 'text',
                'payload' => [
                    'headline' => 'Personería Municipal de Pacho',
                    'subtitle' => 'Organismo de control y vigilancia al servicio de la comunidad y la defensa de los Derechos Humanos.',
                    'cta_text' => 'Radicar PQRSD en línea',
                    'cta_url' => '/pqrsd',
                    'badge' => 'Resolución 017 de 2024',
                ],
                'order' => 1,
            ]);

            // Sección 2: Enlaces / Tarjetas de trámites (33/33/33)
            $cardsSection = Section::create([
                'page_id' => $homePage->id,
                'type' => 'links_cards',
                'layout' => '33_33_33',
                'title' => 'Servicios y Canales de Atención',
                'order' => 2,
                'is_visible' => true,
            ]);

            SectionContent::create([
                'section_id' => $cardsSection->id,
                'content_type' => 'card_link',
                'payload' => [
                    'title' => 'Radicación de PQRSD',
                    'description' => 'Presente peticiones, quejas, reclamos, sugerencias o denuncias con asignación automática de radicado.',
                    'link_url' => '/pqrsd',
                    'icon' => 'FileText',
                    'tag' => 'Trámite Ciudadano',
                ],
                'order' => 1,
            ]);

            SectionContent::create([
                'section_id' => $cardsSection->id,
                'content_type' => 'card_link',
                'payload' => [
                    'title' => 'Consulta de Estado de Solicitud',
                    'description' => 'Haga seguimiento público a su radicado institucional en cualquier momento.',
                    'link_url' => '/pqrsd/consulta',
                    'icon' => 'Search',
                    'tag' => 'Seguimiento',
                ],
                'order' => 2,
            ]);

            SectionContent::create([
                'section_id' => $cardsSection->id,
                'content_type' => 'card_link',
                'payload' => [
                    'title' => 'Transparencia y Acceso a la Información',
                    'description' => 'Consulte la estructura, normatividad, presupuesto e informes de gestión en cumplimiento de la Ley 1712 de 2014.',
                    'link_url' => '/transparencia',
                    'icon' => 'ShieldCheck',
                    'tag' => 'Ley 1712 / 2014',
                ],
                'order' => 3,
            ]);

            // Sección 3: Noticias / Rendición de Cuentas
            $newsSection = Section::create([
                'page_id' => $homePage->id,
                'type' => 'news',
                'layout' => '100',
                'title' => 'Noticias y Rendición de Cuentas',
                'order' => 3,
                'is_visible' => true,
            ]);

            SectionContent::create([
                'section_id' => $newsSection->id,
                'content_type' => 'news_item',
                'payload' => [
                    'title' => 'Adopción del Manual de Identidad Visual Institucional',
                    'summary' => 'Mediante Resolución 017 de 2024, la Personería Municipal formalizó su identidad institucional conforme a la Ley 2345 de 2023.',
                    'date' => '2024-06-12',
                    'category' => 'Institucional',
                ],
                'order' => 1,
            ]);

            SectionContent::create([
                'section_id' => $newsSection->id,
                'content_type' => 'news_item',
                'payload' => [
                    'title' => 'Certificación en Criterios de Accesibilidad Web WCAG 2.1 Nivel AA',
                    'summary' => 'La entidad ratificó su compromiso con el cumplimiento de las directrices de la Resolución 1519 de 2020 de MinTIC.',
                    'date' => '2024-07-31',
                    'category' => 'Gobierno Digital',
                ],
                'order' => 2,
            ]);
        }

        // 2. Página Nuestra Entidad
        Page::withTrashed()->firstOrCreate(['slug' => 'nuestra-entidad'], [
            'title' => 'Nuestra Entidad - Personería Municipal de Pacho',
            'summary' => 'Misión, visión, funciones constitucionales y despacho del personero municipal.',
            'status' => 'published',
            'order' => 2,
            'published_at' => now(),
            'created_by' => $admin->id,
        ]);

        // 3. Página Datos Abiertos
        $openDataPage = Page::withTrashed()->firstOrCreate(['slug' => 'datos-abiertos'], [
            'title' => 'Datos Abiertos - Personería Municipal de Pacho',
            'summary' => 'Estrategia de datos abiertos federada con el portal nacional datos.gov.co.',
            'status' => 'published',
            'order' => 3,
            'published_at' => now(),
            'created_by' => $admin->id,
        ]);

        // Sección: Conjuntos de datos publicados (antes quemados en el frontend,
        // ahora editables desde Admin > Páginas > Datos Abiertos > Secciones).
        if (! Section::withTrashed()->where('page_id', $openDataPage->id)->exists()) {
            $datasetsSection = Section::create([
                'page_id' => $openDataPage->id,
                'type' => 'links_cards',
                'layout' => '100',
                'title' => 'Conjuntos de Datos Disponibles',
                'order' => 1,
                'is_visible' => true,
            ]);

            $datasets = [
                [
                    'title' => 'Radicados PQRSD — Estadísticas Anuales',
                    'description' => 'Número de peticiones, quejas, reclamos, sugerencias y denuncias recibidas por año, clasificadas por tipo y estado de respuesta.',
                    'link_url' => 'https://www.datos.gov.co/',
                    'tag' => 'Gestión Ciudadana',
                    'format' => 'CSV / JSON',
                    'frequency' => 'Anual',
                ],
                [
                    'title' => 'Presupuesto de Ingresos y Gastos',
                    'description' => 'Presupuesto institucional anual aprobado, modificaciones y ejecución presupuestal mensual.',
                    'link_url' => 'https://www.datos.gov.co/',
                    'tag' => 'Financiero',
                    'format' => 'XLSX / CSV',
                    'frequency' => 'Mensual',
                ],
                [
                    'title' => 'Planta de Personal',
                    'description' => 'Cargos de la planta de personal de la Personería Municipal, nivel educativo y modalidad de vinculación.',
                    'link_url' => 'https://www.datos.gov.co/',
                    'tag' => 'Talento Humano',
                    'format' => 'CSV',
                    'frequency' => 'Anual',
                ],
                [
                    'title' => 'Contratos Suscritos',
                    'description' => 'Listado de contratos suscritos con objeto, valor, contratista, modalidad y estado de ejecución.',
                    'link_url' => 'https://www.colombiacompra.gov.co/',
                    'tag' => 'Contratación',
                    'format' => 'CSV / JSON',
                    'frequency' => 'Trimestral',
                ],
                [
                    'title' => 'Informes de Gestión',
                    'description' => 'Informes de gestión institucional y rendición pública de cuentas en formato descargable.',
                    'link_url' => 'https://www.datos.gov.co/',
                    'tag' => 'Gestión Institucional',
                    'format' => 'PDF / XLSX',
                    'frequency' => 'Anual',
                ],
            ];

            foreach ($datasets as $index => $dataset) {
                SectionContent::create([
                    'section_id' => $datasetsSection->id,
                    'content_type' => 'card_link',
                    'payload' => $dataset,
                    'order' => $index + 1,
                ]);
            }
        }
    }
}
