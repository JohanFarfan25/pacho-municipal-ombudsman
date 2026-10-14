<?php

use App\Http\Controllers\Api\AuditLogController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\RoleController;
use App\Http\Controllers\Api\UserController;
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

// 2. Rutas protegidas mediante token Bearer (Sanctum)
Route::middleware('auth:sanctum')->group(function () {
    // Autenticación y perfil
    Route::prefix('auth')->group(function () {
        Route::post('/logout', [AuthController::class, 'logout']);
        Route::get('/me', [AuthController::class, 'me']);
        Route::put('/password', [AuthController::class, 'updatePassword']);
    });

    // Módulo Administrativo y CMS (RBAC)
    Route::prefix('admin')->group(function () {
        // Gestión de Usuarios (Exclusivo Administrador / users.manage)
        Route::middleware('permission:users.manage')->group(function () {
            Route::apiResource('users', UserController::class);
        });
        // Gestión de Roles y Permisos
        Route::middleware('permission:roles.manage')->group(function () {
            Route::get('/roles', [RoleController::class, 'index']);
            Route::get('/roles/permissions', [RoleController::class, 'permissions']);
            Route::post('/roles', [RoleController::class, 'store']);
            Route::put('/roles/{role}', [RoleController::class, 'update']);
            Route::delete('/roles/{role}', [RoleController::class, 'destroy']);
        });
        // Consulta de Auditoría
        Route::middleware('permission:audit.view')->group(function () {
            Route::get('/audit-logs', [AuditLogController::class, 'index']);
        });
    });
});
