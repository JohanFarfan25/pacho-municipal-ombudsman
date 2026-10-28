<?php

namespace Database\Seeders;

use App\Models\Category;
use Illuminate\Database\Seeder;

class CategorySeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $categories = [
            ['name' => 'Institucional', 'slug' => 'institucional'],
            ['name' => 'Gobierno Digital', 'slug' => 'gobierno-digital'],
            ['name' => 'Rendición de Cuentas', 'slug' => 'rendicion-de-cuentas'],
        ];

        foreach ($categories as $category) {
            Category::firstOrCreate(['slug' => $category['slug']], $category);
        }
    }
}
