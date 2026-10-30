<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class UserSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        // El Administrador, los roles y los permisos los crea la migración
        // create_permission_tables. Este seeder solo agrega el Editor de
        // ejemplo; su contraseña puede definirse en .env (SEED_EDITOR_PASSWORD)
        // y debe cambiarse tras el primer ingreso desde "Cambiar contraseña".
        // Editor institucional (Secretaría de la Personería)
        $editor = User::firstOrCreate(
            ['email' => 'editor@personeria-pacho.gov.co'],
            [
                'name' => 'Secretaría General / Editor',
                'password' => Hash::make(env('SEED_EDITOR_PASSWORD') ?: 'EditorPacho2026*'),
                'is_active' => true,
                'email_verified_at' => now(),
            ]
        );
        $editor->assignRole('Editor');
    }
}
