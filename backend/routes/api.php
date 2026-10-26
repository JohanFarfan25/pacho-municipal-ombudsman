<?php

use App\Http\Controllers\Api\AuditLogController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\DocumentController;
use App\Http\Controllers\Api\InstitutionalSettingController;
use App\Http\Controllers\Api\MediaController;
use App\Http\Controllers\Api\MenuController;
use App\Http\Controllers\Api\PageController;
use App\Http\Controllers\Api\RoleController;
use App\Http\Controllers\Api\SearchController;
use App\Http\Controllers\Api\SectionController;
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

// 2. Rutas públicas de consulta ciudadana y trámites (Portal Web Institucional)
Route::prefix('public')->group(function () {
    Route::get('/pages/{slug}', [PageController::class, 'showPublic']);
    Route::get('/documents', [DocumentController::class, 'indexPublic']);
    Route::get('/menus/{code}', [MenuController::class, 'showPublic']);
    Route::get('/settings', [InstitutionalSettingController::class, 'publicIndex']);
    Route::get('/search', [SearchController::class, 'search'])->middleware('throttle:60,1');
});

// 3. Rutas protegidas mediante token Bearer (Sanctum)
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
            Route::post('/roles', [RoleController::class, 'store']);
            Route::put('/roles/{role}', [RoleController::class, 'update']);
            Route::delete('/roles/{role}', [RoleController::class, 'destroy']);
            Route::get('/permissions', [RoleController::class, 'permissions']);
        });

        // Consulta de Auditoría (Anexo 3 Res. 1519)
        Route::middleware('permission:audit.view')->group(function () {
            Route::get('/audit-logs', [AuditLogController::class, 'index']);
        });

        // CMS: Gestión de Páginas Institucionales
        Route::get('/pages', [PageController::class, 'index'])->middleware('permission:pages.view');
        Route::post('/pages', [PageController::class, 'store'])->middleware('permission:pages.create');
        Route::get('/pages/{page}', [PageController::class, 'show'])->middleware('permission:pages.view');
        Route::put('/pages/{page}', [PageController::class, 'update'])->middleware('permission:pages.edit');
        Route::patch('/pages/{page}/status', [PageController::class, 'updateStatus'])->middleware('permission:pages.publish');
        Route::delete('/pages/{page}', [PageController::class, 'destroy'])->middleware('permission:pages.archive');

        // CMS: Constructor Acotado de Secciones y Contenidos Estructurados
        Route::middleware('permission:sections.manage')->group(function () {
            Route::post('/pages/{page}/sections', [SectionController::class, 'store']);
            Route::put('/sections/{section}', [SectionController::class, 'update']);
            Route::post('/pages/{page}/sections/reorder', [SectionController::class, 'reorder']);
            Route::delete('/sections/{section}', [SectionController::class, 'destroy']);

            Route::post('/sections/{section}/contents', [SectionController::class, 'storeContent']);
            Route::put('/section-contents/{content}', [SectionController::class, 'updateContent']);
            Route::delete('/section-contents/{content}', [SectionController::class, 'destroyContent']);
        });

        // CMS: Gestión de Medios Visuales Accesibles
        Route::get('/media', [MediaController::class, 'index'])->middleware('permission:media.view');
        Route::post('/media', [MediaController::class, 'store'])->middleware('permission:media.upload');
        Route::put('/media/{medium}', [MediaController::class, 'update'])->middleware('permission:media.upload');
        Route::delete('/media/{medium}', [MediaController::class, 'destroy'])->middleware('permission:media.delete');

        // CMS: Gestión de Documentos Institucionales y Normativos
        Route::get('/documents', [DocumentController::class, 'index'])->middleware('permission:documents.view');
        Route::post('/documents', [DocumentController::class, 'store'])->middleware('permission:documents.upload');
        Route::get('/documents/{document}', [DocumentController::class, 'show'])->middleware('permission:documents.view');
        Route::put('/documents/{document}', [DocumentController::class, 'update'])->middleware('permission:documents.upload');
        Route::delete('/documents/{document}', [DocumentController::class, 'destroy'])->middleware('permission:documents.delete');

        // Configuración institucional: datos de la entidad, contacto y redes
        // sociales que el portal muestra en el pie de página
        Route::middleware('permission:settings.manage')->group(function () {
            Route::get('/settings', [InstitutionalSettingController::class, 'index']);
            Route::put('/settings', [InstitutionalSettingController::class, 'update']);
        });

        // CMS: Gestión de Menús Jerárquicos
        Route::middleware('permission:menus.manage')->group(function () {
            Route::get('/menus', [MenuController::class, 'index']);
            Route::post('/menus', [MenuController::class, 'store']);
            Route::get('/menus/{menu}', [MenuController::class, 'show']);
            Route::put('/menus/{menu}', [MenuController::class, 'update']);
            Route::delete('/menus/{menu}', [MenuController::class, 'destroy']);
            Route::post('/menus/{menu}/items', [MenuController::class, 'storeItem']);
            Route::put('/menu-items/{item}', [MenuController::class, 'updateItem']);
            Route::delete('/menu-items/{item}', [MenuController::class, 'destroyItem']);
            Route::post('/menus/{menu}/reorder', [MenuController::class, 'reorderItems']);
        });
    });
});
