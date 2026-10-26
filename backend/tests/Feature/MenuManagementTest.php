<?php

namespace Tests\Feature;

use App\Models\Menu;
use App\Models\MenuItem;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class MenuManagementTest extends TestCase
{
    use RefreshDatabase;

    protected User $editor;
    protected string $editorToken;
    protected Menu $menu;

    protected function setUp(): void
    {
        parent::setUp();

        $this->editor = User::create([
            'name' => 'Editor Menus',
            'email' => 'menus@personeria-pacho.gov.co',
            'password' => Hash::make('Password123*'),
            'is_active' => true,
        ]);
        $this->editor->assignRole('Editor');
        $this->editorToken = $this->editor->createToken('menus-token')->plainTextToken;

        $this->menu = Menu::create([
            'name' => 'Menú de Prueba',
            'code' => 'menu_prueba',
            'description' => 'Menú para pruebas de jerarquía de 2 niveles',
        ]);
    }

    public function test_can_create_menu_and_root_item_level_1(): void
    {
        $response = $this->withHeader('Authorization', 'Bearer ' . $this->editorToken)
            ->postJson("/api/admin/menus/{$this->menu->id}/items", [
                'title' => 'Transparencia y Acceso a la Información',
                'url' => '/transparencia',
                'order' => 1,
                'is_active' => true,
            ]);

        $response->assertStatus(201)
            ->assertJson([
                'message' => 'Ítem de menú creado exitosamente.',
                'data' => [
                    'title' => 'Transparencia y Acceso a la Información',
                    'parent_id' => null,
                ],
            ]);

        $this->assertDatabaseHas('menu_items', [
            'menu_id' => $this->menu->id,
            'title' => 'Transparencia y Acceso a la Información',
            'parent_id' => null,
        ]);
    }

    public function test_can_create_child_item_level_2(): void
    {
        $rootItem = MenuItem::create([
            'menu_id' => $this->menu->id,
            'title' => 'Nivel 1 Padre',
            'url' => '#',
            'order' => 1,
            'is_active' => true,
        ]);

        $response = $this->withHeader('Authorization', 'Bearer ' . $this->editorToken)
            ->postJson("/api/admin/menus/{$this->menu->id}/items", [
                'title' => 'Nivel 2 Hijo',
                'url' => '/hijo',
                'parent_id' => $rootItem->id,
                'order' => 1,
                'is_active' => true,
            ]);

        $response->assertStatus(201)
            ->assertJson([
                'message' => 'Ítem de menú creado exitosamente.',
                'data' => [
                    'title' => 'Nivel 2 Hijo',
                    'parent_id' => $rootItem->id,
                ],
            ]);
    }

    public function test_cannot_create_level_3_item_violating_max_depth(): void
    {
        // Nivel 1 (Raíz)
        $level1 = MenuItem::create([
            'menu_id' => $this->menu->id,
            'title' => 'Nivel 1 Raíz',
            'url' => '#',
            'order' => 1,
            'is_active' => true,
        ]);

        // Nivel 2 (Sub-ítem)
        $level2 = MenuItem::create([
            'menu_id' => $this->menu->id,
            'parent_id' => $level1->id,
            'title' => 'Nivel 2 Sub-ítem',
            'url' => '/sub',
            'order' => 1,
            'is_active' => true,
        ]);

        // Intentar crear Nivel 3 (hijo de un hijo) -> Debe rechazarse con 422
        $response = $this->withHeader('Authorization', 'Bearer ' . $this->editorToken)
            ->postJson("/api/admin/menus/{$this->menu->id}/items", [
                'title' => 'Nivel 3 Prohibido',
                'url' => '/sub/sub',
                'parent_id' => $level2->id,
                'order' => 1,
                'is_active' => true,
            ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['parent_id']);
    }

    public function test_public_menu_returns_hierarchical_tree_of_active_items(): void
    {
        $root1 = MenuItem::create([
            'menu_id' => $this->menu->id,
            'title' => 'Institucional',
            'url' => '/institucional',
            'order' => 1,
            'is_active' => true,
        ]);

        MenuItem::create([
            'menu_id' => $this->menu->id,
            'parent_id' => $root1->id,
            'title' => 'Misión y Visión',
            'url' => '/mision-vision',
            'order' => 1,
            'is_active' => true,
        ]);

        // Sub-ítem inactivo (no debe aparecer)
        MenuItem::create([
            'menu_id' => $this->menu->id,
            'parent_id' => $root1->id,
            'title' => 'Borrador Oculto',
            'url' => '/oculto',
            'order' => 2,
            'is_active' => false,
        ]);

        $response = $this->getJson("/api/public/menus/{$this->menu->code}");

        $response->assertStatus(200);

        $items = $response->json('items');
        $this->assertCount(1, $items);
        $this->assertEquals('Institucional', $items[0]['title']);

        // Verificar hijos
        $children = $items[0]['children'];
        $this->assertCount(1, $children);
        $this->assertEquals('Misión y Visión', $children[0]['title']);
    }
}
