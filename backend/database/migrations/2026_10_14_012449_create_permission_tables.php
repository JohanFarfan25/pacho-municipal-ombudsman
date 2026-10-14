<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Permisos del sistema. Sin ellos no hay control de acceso, por eso se
     * crean con la migración y no con un seeder.
     */
    private const PERMISSIONS = [
        // Usuarios y Roles (exclusivo Administrador)
        'users.manage',
        'users.view',
        'users.create',
        'users.edit',
        'users.delete',
        'roles.manage',
        // Páginas y Contenidos
        'pages.view',
        'pages.create',
        'pages.edit',
        'pages.publish',
        'pages.archive',
        // Secciones, Medios y Documentos
        'sections.manage',
        'media.view',
        'media.upload',
        'media.delete',
        'documents.view',
        'documents.upload',
        'documents.delete',
        // Menús, categorías, notificaciones y logos del pie de página
        'menus.manage',
        'categories.manage',
        'notifications.manage',
        'footer_logos.manage',
        // PQRSD
        'pqrsd.view',
        'pqrsd.update_status',
        // Configuración y Auditoría
        'settings.manage',
        'audit.view',
    ];

    /**
     * Rol Editor: gestión de contenido, sin permisos administrativos sensibles.
     * El Administrador recibe todos los permisos.
     */
    private const EDITOR_PERMISSIONS = [
        'pages.view',
        'pages.create',
        'pages.edit',
        'pages.publish',
        'pages.archive',
        'sections.manage',
        'media.view',
        'media.upload',
        'media.delete',
        'documents.view',
        'documents.upload',
        'documents.delete',
        'menus.manage',
        'categories.manage',
        'notifications.manage',
        'footer_logos.manage',
        'pqrsd.view',
        'pqrsd.update_status',
    ];

    /**
     * Run the migrations.
     */
    public function up(): void
    {

        $adminPassword = trim((string) env('SEED_ADMIN_PASSWORD'));

        if ($adminPassword === '') {
            throw new \RuntimeException(
                'Migración cancelada: la variable SEED_ADMIN_PASSWORD no está definida o está vacía. '
                    . 'Debes configurarla en el archivo .env con una contraseña segura antes de ejecutar las migraciones.'
            );
        }

        $teams = config('permission.teams');
        $tableNames = config('permission.table_names');
        $columnNames = config('permission.column_names');
        $pivotRole = $columnNames['role_pivot_key'] ?? 'role_id';
        $pivotPermission = $columnNames['permission_pivot_key'] ?? 'permission_id';

        throw_if(empty($tableNames), 'Error: config/permission.php not loaded. Run [php artisan config:clear] and try again.');
        throw_if($teams && empty($columnNames['team_foreign_key'] ?? null), 'Error: team_foreign_key on config/permission.php not loaded. Run [php artisan config:clear] and try again.');

        /**
         * See `docs/prerequisites.md` for suggested lengths on 'name' and 'guard_name' if "1071 Specified key was too long" errors are encountered.
         */
        Schema::create($tableNames['permissions'], static function (Blueprint $table) {
            $table->id(); // permission id
            $table->string('name');
            $table->string('guard_name');
            $table->timestamps();

            $table->unique(['name', 'guard_name']);
        });

        /**
         * See `docs/prerequisites.md` for suggested lengths on 'name' and 'guard_name' if "1071 Specified key was too long" errors are encountered.
         */
        Schema::create($tableNames['roles'], static function (Blueprint $table) use ($teams, $columnNames) {
            $table->id(); // role id
            if ($teams || config('permission.testing')) { // permission.testing is a fix for sqlite testing
                $table->unsignedBigInteger($columnNames['team_foreign_key'])->nullable();
                $table->index($columnNames['team_foreign_key'], 'roles_team_foreign_key_index');
            }
            $table->string('name');
            $table->string('guard_name');
            $table->timestamps();
            if ($teams || config('permission.testing')) {
                $table->unique([$columnNames['team_foreign_key'], 'name', 'guard_name']);
            } else {
                $table->unique(['name', 'guard_name']);
            }
        });

        Schema::create($tableNames['model_has_permissions'], static function (Blueprint $table) use ($tableNames, $columnNames, $pivotPermission, $teams) {
            $table->unsignedBigInteger($pivotPermission);

            $table->string('model_type');
            $table->unsignedBigInteger($columnNames['model_morph_key']);
            $table->index([$columnNames['model_morph_key'], 'model_type'], 'model_has_permissions_model_id_model_type_index');

            $table->foreign($pivotPermission)
                ->references('id') // permission id
                ->on($tableNames['permissions'])
                ->cascadeOnDelete();
            if ($teams) {
                $table->unsignedBigInteger($columnNames['team_foreign_key']);
                $table->index($columnNames['team_foreign_key'], 'model_has_permissions_team_foreign_key_index');

                $table->primary(
                    [$columnNames['team_foreign_key'], $pivotPermission, $columnNames['model_morph_key'], 'model_type'],
                    'model_has_permissions_permission_model_type_primary'
                );
            } else {
                $table->primary(
                    [$pivotPermission, $columnNames['model_morph_key'], 'model_type'],
                    'model_has_permissions_permission_model_type_primary'
                );
            }
        });

        Schema::create($tableNames['model_has_roles'], static function (Blueprint $table) use ($tableNames, $columnNames, $pivotRole, $teams) {
            $table->unsignedBigInteger($pivotRole);

            $table->string('model_type');
            $table->unsignedBigInteger($columnNames['model_morph_key']);
            $table->index([$columnNames['model_morph_key'], 'model_type'], 'model_has_roles_model_id_model_type_index');

            $table->foreign($pivotRole)
                ->references('id') // role id
                ->on($tableNames['roles'])
                ->cascadeOnDelete();
            if ($teams) {
                $table->unsignedBigInteger($columnNames['team_foreign_key']);
                $table->index($columnNames['team_foreign_key'], 'model_has_roles_team_foreign_key_index');

                $table->primary(
                    [$columnNames['team_foreign_key'], $pivotRole, $columnNames['model_morph_key'], 'model_type'],
                    'model_has_roles_role_model_type_primary'
                );
            } else {
                $table->primary(
                    [$pivotRole, $columnNames['model_morph_key'], 'model_type'],
                    'model_has_roles_role_model_type_primary'
                );
            }
        });

        Schema::create($tableNames['role_has_permissions'], static function (Blueprint $table) use ($tableNames, $pivotRole, $pivotPermission) {
            $table->unsignedBigInteger($pivotPermission);
            $table->unsignedBigInteger($pivotRole);

            $table->foreign($pivotPermission)
                ->references('id') // permission id
                ->on($tableNames['permissions'])
                ->cascadeOnDelete();

            $table->foreign($pivotRole)
                ->references('id') // role id
                ->on($tableNames['roles'])
                ->cascadeOnDelete();

            $table->primary([$pivotPermission, $pivotRole], 'role_has_permissions_permission_id_role_id_primary');
        });

        $this->seedAccessControl($tableNames, $columnNames, $pivotRole, $pivotPermission);

        app('cache')
            ->store(config('permission.cache.store') != 'default' ? config('permission.cache.store') : null)
            ->forget(config('permission.cache.key'));
    }

    /**
     * Datos base obligatorios: permisos, roles Administrador y Editor, y el
     * usuario Administrador inicial (sin él nadie puede ingresar al panel).
     * La contraseña se toma de SEED_ADMIN_PASSWORD o, si no está definida, se
     * usa la de desarrollo; debe cambiarse tras el primer ingreso.
     */
    private function seedAccessControl(array $tableNames, array $columnNames, string $pivotRole, string $pivotPermission): void
    {
        $now = now();
        $guard = 'web';

        DB::table($tableNames['permissions'])->insert(array_map(
            fn(string $name) => ['name' => $name, 'guard_name' => $guard, 'created_at' => $now, 'updated_at' => $now],
            self::PERMISSIONS
        ));
        $permissionIds = DB::table($tableNames['permissions'])->pluck('id', 'name');

        $adminRoleId = DB::table($tableNames['roles'])->insertGetId(['name' => 'Administrador', 'guard_name' => $guard, 'created_at' => $now, 'updated_at' => $now]);
        $editorRoleId = DB::table($tableNames['roles'])->insertGetId(['name' => 'Editor', 'guard_name' => $guard, 'created_at' => $now, 'updated_at' => $now]);

        $rolePermissions = [];
        foreach ($permissionIds as $permissionId) {
            $rolePermissions[] = [$pivotPermission => $permissionId, $pivotRole => $adminRoleId];
        }
        foreach (self::EDITOR_PERMISSIONS as $name) {
            $rolePermissions[] = [$pivotPermission => $permissionIds[$name], $pivotRole => $editorRoleId];
        }
        DB::table($tableNames['role_has_permissions'])->insert($rolePermissions);

        $adminId = DB::table('users')->insertGetId([
            'name' => 'Administrador Personería Pacho',
            'email' => 'admin@personeria-pacho.gov.co',
            'password' => Hash::make(env('SEED_ADMIN_PASSWORD')),
            'is_active' => true,
            'email_verified_at' => $now,
            'created_at' => $now,
            'updated_at' => $now,
        ]);
        DB::table($tableNames['model_has_roles'])->insert([
            $pivotRole => $adminRoleId,
            'model_type' => 'App\\Models\\User',
            $columnNames['model_morph_key'] => $adminId,
        ]);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        $tableNames = config('permission.table_names');

        throw_if(empty($tableNames), 'Error: config/permission.php not found and defaults could not be merged. Please publish the package configuration before proceeding, or drop the tables manually.');

        Schema::dropIfExists($tableNames['role_has_permissions']);
        Schema::dropIfExists($tableNames['model_has_roles']);
        Schema::dropIfExists($tableNames['model_has_permissions']);
        Schema::dropIfExists($tableNames['roles']);
        Schema::dropIfExists($tableNames['permissions']);
    }
};
