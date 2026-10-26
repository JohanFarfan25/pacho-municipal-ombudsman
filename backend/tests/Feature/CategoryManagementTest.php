<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class CategoryManagementTest extends TestCase
{
    use RefreshDatabase;

    protected User $editor;

    protected string $editorToken;

    protected function setUp(): void
    {
        parent::setUp();

        $permission = Permission::findOrCreate('categories.manage', 'web');

        $role = Role::findOrCreate('Editor', 'web');
        $role->givePermissionTo($permission);

        $this->editor = User::create([
            'name' => 'Editor de Contenido',
            'email' => 'categorias@personeria-pacho.gov.co',
            'password' => Hash::make('Password123*'),
            'is_active' => true,
        ]);

        $this->editor->assignRole($role);

        $this->editorToken = $this->editor
            ->createToken('categories-token')
            ->plainTextToken;
    }

    public function test_list_categories_successfully(): void
    {
        Category::create([
            'name' => 'Noticias',
            'slug' => 'noticias',
        ]);

        Category::create([
            'name' => 'Transparencia',
            'slug' => 'transparencia',
        ]);

        $response = $this->withToken($this->editorToken)
            ->getJson('/api/admin/categories');

        $response->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonFragment([
                'name' => 'Noticias',
                'slug' => 'noticias',
            ])
            ->assertJsonFragment([
                'name' => 'Transparencia',
                'slug' => 'transparencia',
            ]);
    }

    public function test_create_category_generates_slug_automatically(): void
    {
        $response = $this->withToken($this->editorToken)
            ->postJson('/api/admin/categories', [
                'name' => 'Atención Ciudadana',
            ]);

        $response->assertCreated()
            ->assertJson([
                'message' => 'Categoría creada exitosamente.',
                'data' => [
                    'name' => 'Atención Ciudadana',
                    'slug' => 'atencion-ciudadana',
                ],
            ]);

        $category = Category::where(
            'slug',
            'atencion-ciudadana'
        )->first();

        $this->assertNotNull($category);

        $this->assertDatabaseHas('audit_logs', [
            'action' => 'category.created',
            'model_id' => $category->id,
        ]);
    }

    public function test_create_categories_with_duplicate_names_generates_unique_slugs(): void
    {
        Category::create([
            'name' => 'Noticias',
            'slug' => 'noticias',
        ]);

        $response = $this->withToken($this->editorToken)
            ->postJson('/api/admin/categories', [
                'name' => 'Noticias',
            ]);

        $response->assertCreated()
            ->assertJsonPath('data.slug', 'noticias-1');

        $this->assertDatabaseHas('categories', [
            'name' => 'Noticias',
            'slug' => 'noticias-1',
        ]);
    }

    public function test_create_category_fails_without_required_name(): void
    {
        $response = $this->withToken($this->editorToken)
            ->postJson('/api/admin/categories', [
                'slug' => 'noticias',
            ]);

        $response->assertUnprocessable()
            ->assertJsonValidationErrors(['name']);
    }

    public function test_create_category_fails_with_duplicate_explicit_slug(): void
    {
        Category::create([
            'name' => 'Noticias',
            'slug' => 'noticias',
        ]);

        $response = $this->withToken($this->editorToken)
            ->postJson('/api/admin/categories', [
                'name' => 'Noticias institucionales',
                'slug' => 'noticias',
            ]);

        $response->assertUnprocessable()
            ->assertJsonValidationErrors(['slug']);
    }

    public function test_update_category_successfully(): void
    {
        $category = Category::create([
            'name' => 'Noticias',
            'slug' => 'noticias',
        ]);

        $response = $this->withToken($this->editorToken)
            ->putJson("/api/admin/categories/{$category->id}", [
                'name' => 'Noticias Institucionales',
                'slug' => 'noticias-institucionales',
            ]);

        $response->assertOk()
            ->assertJson([
                'message' => 'Categoría actualizada exitosamente.',
                'data' => [
                    'name' => 'Noticias Institucionales',
                    'slug' => 'noticias-institucionales',
                ],
            ]);

        $this->assertDatabaseHas('categories', [
            'id' => $category->id,
            'name' => 'Noticias Institucionales',
            'slug' => 'noticias-institucionales',
        ]);

        $this->assertDatabaseHas('audit_logs', [
            'action' => 'category.updated',
            'model_id' => $category->id,
        ]);
    }

    public function test_update_category_allows_keeping_its_existing_slug(): void
    {
        $category = Category::create([
            'name' => 'Noticias',
            'slug' => 'noticias',
        ]);

        $response = $this->withToken($this->editorToken)
            ->putJson("/api/admin/categories/{$category->id}", [
                'name' => 'Noticias Municipales',
                'slug' => 'noticias',
            ]);

        $response->assertOk()
            ->assertJsonPath('data.name', 'Noticias Municipales')
            ->assertJsonPath('data.slug', 'noticias');
    }

    public function test_delete_category_successfully(): void
    {
        $category = Category::create([
            'name' => 'Categoría Temporal',
            'slug' => 'categoria-temporal',
        ]);

        $categoryId = $category->id;

        $response = $this->withToken($this->editorToken)
            ->deleteJson("/api/admin/categories/{$categoryId}");

        $response->assertOk()
            ->assertJson([
                'message' => 'Categoría eliminada exitosamente.',
            ]);

        // Compatible con eliminación física o SoftDeletes.
        $this->assertNull(Category::find($categoryId));

        $this->assertDatabaseHas('audit_logs', [
            'action' => 'category.deleted',
            'model_id' => $categoryId,
        ]);
    }

    public function test_category_management_requires_authentication(): void
    {
        $this->getJson('/api/admin/categories')
            ->assertUnauthorized();
    }
}
