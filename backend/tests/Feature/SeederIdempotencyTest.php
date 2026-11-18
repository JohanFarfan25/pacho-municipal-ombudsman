<?php

namespace Tests\Feature;

use App\Models\InstitutionalSetting;
use App\Models\Menu;
use App\Models\MenuItem;
use App\Models\Page;
use App\Models\Section;
use App\Models\SectionContent;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

/**
 * Una instalación limpia con solo `php artisan migrate` ya trae lo
 * obligatorio (control de acceso, administrador, configuración, páginas
 * exigidas por norma y menú principal). Los seeders agregan el contenido de
 * ejemplo y pueden volver a ejecutarse sin fallar, duplicar ni revivir lo que
 * el funcionario eliminó o editó.
 */
class SeederIdempotencyTest extends TestCase
{
    use RefreshDatabase;

    private const REQUIRED_PAGES = [
        'inicio', 'datos-abiertos', 'noticias', 'transparencia',
        'atencion-ciudadana', 'politica-privacidad', 'terminos-y-condiciones', 'normatividad',
    ];

    public function test_migrations_alone_create_required_base_data(): void
    {
        $this->assertSame(26, Permission::count());
        $this->assertSame(26, Role::findByName('Administrador', 'web')->permissions()->count());
        $this->assertSame(18, Role::findByName('Editor', 'web')->permissions()->count());
        $this->assertSame(1, User::count());
        $this->assertTrue(User::where('email', 'admin@personeria-pacho.gov.co')->sole()->hasRole('Administrador'));
        $this->assertSame(36, InstitutionalSetting::count());

        $this->assertEqualsCanonicalizing(self::REQUIRED_PAGES, Page::pluck('slug')->all());
        $this->assertSame(9, Section::count());
        $this->assertSame(21, SectionContent::count());
        $transparency = Page::where('slug', 'transparencia')->sole();
        $this->assertSame(12, SectionContent::whereIn('section_id', $transparency->sections()->where('type', 'links_cards')->pluck('id'))->count());

        $this->assertSame(['main_header'], Menu::pluck('code')->all());
        $this->assertSame(16, MenuItem::count());
    }

    public function test_required_pages_are_public(): void
    {
        foreach (self::REQUIRED_PAGES as $slug) {
            $this->getJson("/api/public/pages/{$slug}")->assertOk();
        }
    }

    public function test_seeders_add_demo_content_on_top_of_migrations(): void
    {
        $this->seed(DatabaseSeeder::class);

        $this->assertSame(2, User::count());
        $this->assertSame(9, Page::count());
        $this->assertSame(13, Section::count());
        $this->assertSame(32, SectionContent::count());
        $this->assertSame(2, Menu::count());
        $this->assertSame(19, MenuItem::count());
        $this->assertSame(3, Page::where('slug', 'inicio')->sole()->sections()->count());
    }

    public function test_reseeding_does_not_fail_duplicate_or_restore_deleted_content(): void
    {
        $this->seed(DatabaseSeeder::class);

        Page::where('slug', 'noticias')->first()->delete();
        Page::where('slug', 'inicio')->first()->update(['title' => 'Inicio editado']);
        Page::where('slug', 'datos-abiertos')->first()->sections()->first()->delete();

        $this->seed(DatabaseSeeder::class);

        $this->assertSame(9, Page::withTrashed()->count());
        $this->assertTrue(Page::withTrashed()->where('slug', 'noticias')->first()->trashed());
        $this->assertSame('Inicio editado', Page::where('slug', 'inicio')->value('title'));
        $this->assertSame(0, Page::where('slug', 'datos-abiertos')->first()->sections()->count());
        $this->assertSame(12, Section::count());
        $this->assertSame(19, MenuItem::count());
        $this->assertSame(2, User::count());
    }
}
