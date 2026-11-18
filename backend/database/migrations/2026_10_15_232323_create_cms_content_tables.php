<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Crea la estructura inicial del CMS institucional.
     *
     * Define las tablas para administrar archivos multimedia, páginas,
     * documentos, secciones y contenidos. Establece sus relaciones,
     * restricciones, índices y mecanismos de eliminación lógica.
     *
     * Finalmente, registra las páginas institucionales iniciales con
     * sus respectivas secciones y contenidos.
     *
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     */
    public function up(): void
    {
        /**
         * Tabla: media
         * 
         * Almacena los archivos multimedia cargados al portal institucional, como
         * imágenes y otros recursos digitales. Registra el nombre original del
         * archivo, su nombre interno, la ubicación de almacenamiento, el tipo MIME,
         * el tamaño y el texto alternativo requerido para la accesibilidad.
         * Cada archivo se relaciona con el usuario que lo cargó. Se incluyen marcas
         * de tiempo y eliminación lógica para conservar el registro de los archivos.
         * 
         * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
         */
        Schema::create('media', function (Blueprint $table) {
            $table->id();
            $table->string('filename');
            $table->string('original_name');
            $table->string('disk_path', 500);
            $table->string('mime_type', 100);
            $table->unsignedInteger('file_size');
            $table->string('alt_text')->comment('Texto alternativo obligatorio WCAG 2.1 AA');
            $table->foreignId('uploaded_by')->constrained('users')->onDelete('restrict');
            $table->timestamps();
            $table->softDeletes();
        });

        /**
         * Tabla: pages
         * 
         * Almacena las páginas administrables del portal institucional, incluyendo
         * su título, dirección amigable (slug), resumen, estado de publicación y
         * posición de visualización.
         * 
         * También registra los metadatos SEO, la fecha de publicación y los usuarios
         * responsables de la creación y última actualización. El índice compuesto
         * permite consultar las páginas según su estado y fecha de publicación.
         * 
         * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
         */
        Schema::create('pages', function (Blueprint $table) {
            $table->id();
            $table->string('title');
            $table->string('slug')->unique();
            $table->text('summary')->nullable();
            $table->enum('status', ['draft', 'published', 'archived'])->default('draft')->index();
            $table->unsignedInteger('order')->default(0);
            $table->string('meta_title')->nullable();
            $table->string('meta_description', 500)->nullable();
            $table->timestamp('published_at')->nullable()->index();
            $table->foreignId('created_by')->constrained('users')->onDelete('restrict');
            $table->foreignId('updated_by')->nullable()->constrained('users')->onDelete('set null');
            $table->timestamps();
            $table->softDeletes();

            $table->index(['status', 'published_at']);
        });

        /**
         * Tabla: documents
         * 
         * Registra los documentos institucionales publicados o disponibles para
         * consulta ciudadana, como resoluciones, circulares, informes y otros actos administrativos.
         * 
         * Almacena la descripción, ubicación del archivo, formato, tamaño, tipo
         * normativo, fechas de expedición y publicación, y estado de vigencia.
         * Cada documento se relaciona con el usuario que lo cargó y, opcionalmente,
         * con la página institucional en la que se encuentra asociado.
         * 
         * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
         */
        Schema::create('documents', function (Blueprint $table) {
            $table->id();
            $table->string('title');
            $table->text('description')->nullable();
            $table->string('file_path', 500);
            $table->string('file_format', 50)->comment('pdf, docx, xlsx, etc.');
            $table->unsignedInteger('file_size');
            $table->string('norm_type', 100)->nullable()->comment('Resolución, Circular, etc.');
            $table->date('expedition_date')->nullable();
            $table->date('publication_date')->nullable();
            $table->enum('validity', ['vigente', 'derogada', 'modificada'])->default('vigente');
            $table->foreignId('uploaded_by')->constrained('users')->onDelete('restrict');
            $table->foreignId('page_id')->nullable()->constrained('pages')->nullOnDelete();
            $table->timestamps();
            $table->softDeletes();
        });

        /**
         * Tabla: sections
         * 
         * Define las secciones que componen cada página del portal. Permite organizar
         * la presentación de la información mediante tipos como banners, bloques de
         * texto e imagen, noticias, tarjetas de enlaces, documentos y carruseles.
         * 
         * Cada sección pertenece a una página y dispone de una configuración de
         * distribución visual, título, orden y visibilidad. La eliminación de una
         * página elimina sus secciones relacionadas mediante la clave foránea.
         * 
         * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
         */
        Schema::create('sections', function (Blueprint $table) {
            $table->id();
            $table->foreignId('page_id')->constrained('pages')->onDelete('cascade');
            $table->enum('type', ['banner', 'text_image', 'news', 'links_cards', 'contact_pqrsd', 'documents', 'logos_carousel']);
            $table->enum('layout', ['100', '50_50', '33_33_33'])->default('100');
            $table->string('title')->nullable();
            $table->unsignedInteger('order')->default(0);
            $table->boolean('is_visible')->default(true);
            $table->timestamps();
            $table->softDeletes();

            $table->index(['page_id', 'order']);
        });

        /**
         * Tabla: section_contents
         * 
         * Almacena los elementos de contenido asociados a cada sección, como textos,
         * imágenes, noticias, tarjetas de enlaces, documentos normativos y logotipos.
         * 
         * El campo payload contiene, en formato JSON, los datos específicos de cada
         * elemento y sus metadatos. El campo order determina la posición de cada contenido dentro de la sección.
         * 
         * Cada registro pertenece a una sección y se conserva el historial mediante
         * marcas de tiempo y eliminación lógica.
         * 
         * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
         */
        Schema::create('section_contents', function (Blueprint $table) {
            $table->id();
            $table->foreignId('section_id')->constrained('sections')->onDelete('cascade');
            $table->enum('content_type', ['text', 'image', 'news_item', 'card_link', 'normative_document', 'logo_link']);
            $table->json('payload')->comment('Estructura validada de contenido y metadatos');
            $table->unsignedInteger('order')->default(0);
            $table->timestamps();
            $table->softDeletes();

            $table->index(['section_id', 'order']);
        });

        /**
         * Carga inicial de las páginas institucionales.
         * 
         * Registra las páginas requeridas por la estructura del portal y las
         * disposiciones normativas contempladas en esta migración. También crea
         * las secciones y los contenidos iniciales definidos para cada página.
         * 
         * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
         */
        $this->seedRequiredPages();
    }

    /**
     * Páginas obligatorias por norma (Ley 1712 de 2014, Res. MinTIC 1519 de
     * 2020, Ley 1581 de 2012) o porque el portal las busca por slug. Todo su
     * contenido es editable luego desde Admin > Páginas. En los textos,
     * {{correo_contacto}}, {{direccion}}, {{horario}}, etc. se reemplazan en
     * el portal por los valores de Admin > Configuración institucional.
     * 
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     */
    private function seedRequiredPages(): void
    {
        $adminId = DB::table('users')->where('email', 'admin@personeria-pacho.gov.co')->value('id')
            ?? DB::table('users')->orderBy('id')->value('id');

        foreach ($this->requiredPages() as $order => $page) {
            $now = now();
            $pageId = DB::table('pages')->insertGetId([
                'title' => $page['title'],
                'slug' => $page['slug'],
                'summary' => $page['summary'],
                'status' => 'published',
                'order' => $order + 1,
                'meta_title' => $page['meta_title'] ?? null,
                'meta_description' => $page['meta_description'] ?? null,
                'published_at' => $now,
                'created_by' => $adminId,
                'created_at' => $now,
                'updated_at' => $now,
            ]);

            foreach ($page['sections'] ?? [] as $sectionOrder => $section) {
                $sectionId = DB::table('sections')->insertGetId([
                    'page_id' => $pageId,
                    'type' => $section['type'],
                    'layout' => $section['layout'] ?? '100',
                    'title' => $section['title'] ?? null,
                    'order' => $sectionOrder + 1,
                    'is_visible' => true,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);

                foreach ($section['contents'] as $contentOrder => [$contentType, $payload]) {
                    DB::table('section_contents')->insert([
                        'section_id' => $sectionId,
                        'content_type' => $contentType,
                        'payload' => json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                        'order' => $contentOrder + 1,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ]);
                }
            }
        }
    }

    /**
     * Define la configuración inicial de las páginas institucionales del portal.
     *
     * Devuelve un arreglo con los datos de cada página, incluidos su título,
     * slug, resumen, metadatos SEO y, cuando corresponda, sus secciones y contenidos.
     *
     * Utiliza funciones auxiliares para construir de manera uniforme los bloques
     * de texto y las tarjetas de enlaces que se almacenarán en el CMS.
     *
     * Los contenidos definidos sirven como estructura inicial para las páginas
     * institucionales y pueden editarse posteriormente desde el módulo administrativo.
     *
     * @return array Configuración inicial de páginas, secciones y contenidos.
     * @author Johan Alexander Farfán Sierra
     */
    private function requiredPages(): array
    {
        $card = fn(string $icon, string $title, string $description, string $tag, ?string $url = null) => ['card_link', array_filter([
            'icon' => $icon,
            'title' => $title,
            'description' => $description,
            'tag' => $tag,
            'link_url' => $url,
        ])];
        $text = fn(string $body) => ['text', ['body' => $body]];

        return [
            [
                'slug' => 'inicio',
                'title' => 'Inicio - Personería Municipal de Pacho',
                'summary' => 'Portal oficial institucional de la Personería Municipal de Pacho, Cundinamarca.',
                'meta_title' => 'Personería Municipal de Pacho | Defendiendo tus Derechos',
                'meta_description' => 'Sitio oficial de la Personería Municipal de Pacho, Cundinamarca. Veeduría, derechos humanos y atención ciudadana.',
            ],
            [
                'slug' => 'datos-abiertos',
                'title' => 'Datos Abiertos - Personería Municipal de Pacho',
                'summary' => 'Estrategia de datos abiertos federada con el portal nacional datos.gov.co.',
            ],
            [
                'slug' => 'noticias',
                'title' => 'Noticias - Personería Municipal de Pacho',
                'summary' => 'Comunicados, boletines oficiales y rendición de cuentas de la entidad.',
            ],
            [
                // Ley 1712 de 2014 y Resolución MinTIC 1519 de 2020.
                // TransparencyPage.tsx representa esta página con un diseño propio:
                // el contenido anterior a las tarjetas se muestra como un recuadro
                // informativo sobre el derecho de acceso a la información, mientras
                // que el contenido posterior se presenta como una nota normativa.
                // El campo summary contiene el texto introductorio de la página.
                'slug' => 'transparencia',
                'title' => 'Transparencia y Acceso a la Información',
                'summary' => 'La Personería Municipal de Pacho, Cundinamarca, en cumplimiento de la Ley de Transparencia y del Derecho de Acceso a la Información Pública (Ley 1712 de 2014), publica a continuación las categorías de información de obligatorio acceso por parte de la ciudadanía.',
                'meta_title' => 'Transparencia y Acceso a la Información | Personería de Pacho',
                'meta_description' => 'Categorías de información de transparencia activa de la Personería Municipal de Pacho según la Ley 1712 de 2014 y la Resolución MinTIC 1519 de 2020.',
                'sections' => [
                    [
                        'type' => 'text_image',
                        'title' => 'Derecho de Acceso a la Información',
                        'contents' => [$text('Toda persona tiene derecho a solicitar y recibir información de entidades públicas. Si la información que busca no está disponible aquí, puede radicar una <a href="/pqrsd">solicitud de información (PQRSD)</a> o escribir a <strong>{{correo_contacto}}</strong>. Los tiempos de respuesta son de máximo <strong>15 días hábiles</strong> según el Art. 14 de la Ley 1755 de 2015.')],
                    ],
                    [
                        'type' => 'links_cards',
                        'layout' => '33_33_33',
                        'title' => 'Categorías de Transparencia Activa',
                        'contents' => [
                            $card('Landmark', 'Estructura Orgánica', 'Organigrama, funciones y dependencias de la Personería Municipal de Pacho.', 'Ley 1712 de 2014, Art. 9 Num. 1'),
                            $card('Scale', 'Normativa Aplicable', 'Marco legal que rige la actuación de la Personería: Constitución, leyes, decretos y resoluciones.', 'Ley 1712 de 2014, Art. 9 Num. 4', '/normatividad'),
                            $card('Wallet', 'Presupuesto e Información Financiera', 'Presupuesto anual aprobado, ejecución presupuestal e informes financieros.', 'Ley 1712 de 2014, Art. 9 Num. 5'),
                            $card('ClipboardList', 'Planes, Programas y Proyectos', 'Plan de Acción Institucional, Plan Anticorrupción y de Atención al Ciudadano (PAAC).', 'Ley 1712 de 2014, Art. 9 Num. 2'),
                            $card('BarChart3', 'Informes de Gestión', 'Informes de gestión institucional, informes de auditoría y rendición de cuentas.', 'Ley 1712 de 2014, Art. 9 Num. 5', '/normatividad?type=informe'),
                            $card('Users', 'Talento Humano', 'Planta de personal, manual de funciones, convocatorias y contratación.', 'Ley 1712 de 2014, Art. 9 Num. 3'),
                            $card('Phone', 'Canales de Atención', 'Dirección física, teléfonos de contacto, correo institucional y horarios de atención.', 'Ley 1712 de 2014, Art. 9 Num. 1'),
                            $card('FileSearch', 'Trámites y Servicios (PQRSD)', 'Descripción de trámites, tiempos de respuesta y formulario de radicación ciudadana.', 'Ley 1712 de 2014, Art. 9 Num. 6', '/pqrsd'),
                            $card('Globe', 'Datos Abiertos', 'Conjuntos de datos publicados en formato reutilizable en el portal datos.gov.co.', 'Ley 1712 de 2014, Art. 11', '/datos-abiertos'),
                            $card('Handshake', 'Contratación', 'Procesos contractuales, contratos suscritos y publicados en el portal SECOP II.', 'Ley 1712 de 2014, Art. 9 Num. 7', 'https://www.colombiacompra.gov.co/'),
                            $card('ShieldCheck', 'Control Interno y Disciplinario', 'Informes del Sistema de Control Interno y estadísticas disciplinarias.', 'Ley 1712 de 2014, Res. 1519 de 2020'),
                            $card('Newspaper', 'Publicaciones y Comunicados', 'Comunicados oficiales, boletines institucionales y cobertura de medios.', 'Ley 1712 de 2014, Art. 9 Num. 2'),
                        ],
                    ],
                    [
                        'type' => 'text_image',
                        'title' => 'Marco normativo',
                        'contents' => [$text('Información publicada en cumplimiento de la <strong>Ley 1712 de 2014</strong>, el <strong>Decreto 1081 de 2015</strong> y la <strong>Resolución MinTIC 1519 de 2020</strong>. Para solicitar información que no esté disponible en esta sección, contáctenos al correo <a href="mailto:{{correo_contacto}}">{{correo_contacto}}</a>.')],
                    ],
                ],
            ],
            [
                // Res. 1519 de 2020, menú "Atención y servicios a la ciudadanía".
                'slug' => 'atencion-ciudadana',
                'title' => 'Atención y Servicios a la Ciudadanía',
                'summary' => 'Canales, horarios y tiempos de respuesta para la atención de la ciudadanía.',
                'sections' => [
                    [
                        'type' => 'text_image',
                        'title' => 'Canales y horarios de atención',
                        'contents' => [$text(<<<'HTML'
                            <p><strong>Atención presencial:</strong> {{direccion}}.</p>
                            <p><strong>Horario de atención:</strong><br>{{horario}}</p>
                            <p><strong>Correo institucional:</strong> {{correo_contacto}}</p>
                            <p><strong>Notificaciones judiciales:</strong> {{correo_notificaciones}}</p>
                            <p><strong>Canal virtual:</strong> formulario de radicación de PQRSD disponible las 24 horas en este portal. Las solicitudes recibidas fuera del horario de atención se entienden radicadas el siguiente día hábil.</p>
                        HTML)],
                    ],
                    [
                        'type' => 'links_cards',
                        'layout' => '33_33_33',
                        'title' => 'Trámites y servicios en línea',
                        'contents' => [
                            $card('FileText', 'Radicar PQRSD', 'Presente peticiones, quejas, reclamos, sugerencias o denuncias y reciba un número de radicado.', 'Trámite en línea', '/pqrsd'),
                            $card('Search', 'Consultar estado de radicado', 'Haga seguimiento a su solicitud con el número de radicado.', 'Seguimiento', '/pqrsd/consulta'),
                            $card('ShieldCheck', 'Transparencia y acceso a la información', 'Información pública de la entidad según la Ley 1712 de 2014.', 'Ley 1712 de 2014', '/transparencia'),
                        ],
                    ],
                    [
                        'type' => 'text_image',
                        'title' => 'Tiempos de respuesta (Ley 1755 de 2015)',
                        'contents' => [$text(<<<'HTML'
                            <ul>
                            <li><strong>Peticiones en interés general o particular:</strong> 15 días hábiles.</li>
                            <li><strong>Solicitudes de documentos e información:</strong> 10 días hábiles.</li>
                            <li><strong>Consultas:</strong> 30 días hábiles.</li>
                            <li><strong>Quejas, reclamos y denuncias:</strong> 15 días hábiles.</li>
                            </ul>
                            <p>Cuando no sea posible responder en estos plazos, la entidad informará antes de su vencimiento el motivo y la fecha en que dará respuesta.</p>
                        HTML)],
                    ],
                ],
            ],
            [
                // Ley 1581 de 2012, Decreto 1074 de 2015 y Res. 1519 de 2020.
                'slug' => 'politica-privacidad',
                'title' => 'Política de Tratamiento de Datos Personales',
                'summary' => 'Política de tratamiento y protección de datos personales de la Personería Municipal de Pacho (Ley 1581 de 2012).',
                'sections' => [
                    [
                        'type' => 'text_image',
                        'title' => 'Política de tratamiento de datos personales',
                        'contents' => [$text(<<<'HTML'
                            <p><em>Texto base: la entidad debe revisarlo y ajustarlo a su política aprobada.</em></p>
                            <h3>1. Responsable del tratamiento</h3>
                            <p>{{nombre_entidad}}, NIT {{nit}}, con domicilio en {{direccion}}. Correo: {{correo_contacto}}.</p>
                            <h3>2. Marco normativo</h3>
                            <p>Ley Estatutaria 1581 de 2012, Decreto 1074 de 2015 (Capítulos 25 y 26) y demás normas que las modifiquen o complementen.</p>
                            <h3>3. Finalidades del tratamiento</h3>
                            <ul>
                            <li>Recibir, tramitar y responder peticiones, quejas, reclamos, sugerencias y denuncias (PQRSD).</li>
                            <li>Cumplir las funciones constitucionales y legales de la Personería como agente del Ministerio Público.</li>
                            <li>Enviar comunicaciones relacionadas con los trámites y servicios solicitados.</li>
                            <li>Elaborar estadísticas e informes de gestión con datos anonimizados.</li>
                            </ul>
                            <h3>4. Derechos de los titulares</h3>
                            <ul>
                            <li>Conocer, actualizar y rectificar sus datos personales.</li>
                            <li>Solicitar prueba de la autorización otorgada.</li>
                            <li>Ser informado sobre el uso que se ha dado a sus datos.</li>
                            <li>Presentar quejas ante la Superintendencia de Industria y Comercio.</li>
                            <li>Revocar la autorización o solicitar la supresión de los datos cuando no exista un deber legal de conservarlos.</li>
                            <li>Acceder gratuitamente a sus datos personales.</li>
                            </ul>
                            <h3>5. Consultas y reclamos</h3>
                            <p>Las consultas se atenderán en máximo 10 días hábiles y los reclamos en máximo 15 días hábiles, a través de la radicación de PQRSD en este portal o del correo {{correo_contacto}}.</p>
                            <h3>6. Datos sensibles y de menores de edad</h3>
                            <p>El suministro de datos sensibles es facultativo. Los datos de niños, niñas y adolescentes se tratarán respetando su interés superior y sus derechos fundamentales.</p>
                            <h3>7. Vigencia</h3>
                            <p>Esta política rige a partir de su publicación en el portal institucional.</p>
                        HTML)],
                    ],
                ],
            ],
            [
                // Res. 1519 de 2020, términos y condiciones de uso del sitio.
                'slug' => 'terminos-y-condiciones',
                'title' => 'Términos y Condiciones de Uso',
                'summary' => 'Condiciones de uso del portal web de la Personería Municipal de Pacho.',
                'sections' => [
                    [
                        'type' => 'text_image',
                        'title' => 'Términos y condiciones de uso del portal',
                        'contents' => [$text(<<<'HTML'
                            <p><em>Texto base: la entidad debe revisarlo y ajustarlo.</em></p>
                            <h3>1. Aceptación</h3>
                            <p>El acceso y uso de este portal implica la aceptación de estos términos y condiciones, así como de la <a href="/politica-privacidad">Política de Tratamiento de Datos Personales</a>.</p>
                            <h3>2. Objeto del portal</h3>
                            <p>Informar a la ciudadanía sobre la gestión de {{nombre_entidad}}, publicar la información exigida por la Ley 1712 de 2014 y habilitar canales de atención como la radicación de PQRSD.</p>
                            <h3>3. Uso adecuado</h3>
                            <p>El usuario se compromete a usar el portal de forma lícita, a no suministrar información falsa y a no realizar acciones que afecten su funcionamiento o seguridad.</p>
                            <h3>4. Propiedad intelectual</h3>
                            <p>Los contenidos publicados son de la entidad o se usan con autorización. Pueden reproducirse citando la fuente, salvo que se indique lo contrario.</p>
                            <h3>5. Enlaces a otros sitios</h3>
                            <p>El portal puede contener enlaces a sitios de otras entidades. La Personería no es responsable de sus contenidos ni de sus políticas.</p>
                            <h3>6. Responsabilidad</h3>
                            <p>La entidad procura que la información publicada sea exacta y esté actualizada, y corregirá los errores que se le informen a través de {{correo_contacto}}.</p>
                            <h3>7. Modificaciones</h3>
                            <p>Estos términos pueden actualizarse en cualquier momento; la versión vigente es la publicada en esta página.</p>
                        HTML)],
                    ],
                ],
            ],
        ];
    }

    /**
     * Revierte la migración eliminando las tablas creadas por el método up().
     *
     * Las tablas se eliminan en orden inverso a sus dependencias para evitar
     * conflictos con las claves foráneas.
     *
     * IMPORTANTE: esta operación elimina los datos almacenados en las tablas
     * afectadas. Debe ejecutarse con precaución en entornos con información
     * que deba conservarse.
     *
     * @author Johan Alexander Farfán Sierra
     */
    public function down(): void
    {
        Schema::dropIfExists('section_contents');
        Schema::dropIfExists('sections');
        Schema::dropIfExists('documents');
        Schema::dropIfExists('pages');
        Schema::dropIfExists('media');
    }
};
