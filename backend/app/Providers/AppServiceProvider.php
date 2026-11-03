<?php

namespace App\Providers;

use Illuminate\Foundation\Console\ServeCommand;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // `php artisan serve` arranca un proceso `php -S` aparte que usa el
        // php.ini del sistema (2 MB de subida por defecto). Se le agrega
        // php/uploads.ini con PHP_INI_SCAN_DIR para permitir documentos grandes.
        if ($this->app->runningInConsole() && ($_SERVER['argv'][1] ?? null) === 'serve') {
            ServeCommand::$passthroughVariables[] = 'PHP_INI_SCAN_DIR';
            $scanDir = (getenv('PHP_INI_SCAN_DIR') ?: '') . PATH_SEPARATOR . base_path('php');
            putenv("PHP_INI_SCAN_DIR={$scanDir}");
            $_ENV['PHP_INI_SCAN_DIR'] = $_SERVER['PHP_INI_SCAN_DIR'] = $scanDir;
        }
    }
}
