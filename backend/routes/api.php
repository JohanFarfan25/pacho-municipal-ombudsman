<?php

use App\Http\Controllers\Api\AuthController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| API Routes — Personería Municipal de Pacho, Cundinamarca
|--------------------------------------------------------------------------
| Rutas públicas y administrativas protegidas mediante Laravel Sanctum
| y control de acceso basado en roles y permisos (RBAC).
*/

// 1. Rutas públicas de autenticación
Route::prefix('auth')->group(function () {
    Route::post('/login', [AuthController::class, 'login']);
});

// 3. Rutas protegidas mediante token Bearer (Sanctum)
Route::middleware('auth:sanctum')->group(function () {
    // Autenticación y perfil
    Route::prefix('auth')->group(function () {
        Route::post('/logout', [AuthController::class, 'logout']);
        Route::get('/me', [AuthController::class, 'me']);
        Route::put('/password', [AuthController::class, 'updatePassword']);
    });
});