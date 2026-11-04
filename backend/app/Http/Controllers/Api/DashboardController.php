<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Obtener los agregados estadísticos para las gráficas del panel administrativo.
 *
 * Centraliza los conteos y las tendencias de los diferentes módulos del sistema
 * en un único endpoint, evitando que el frontend deba consultar y paginar
 * listados completos para construir sus propias estadísticas.
 *
 * Cada conjunto de estadísticas se incluye en la respuesta únicamente cuando
 * el usuario autenticado cuenta con el permiso correspondiente.
 *
 * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
 */
class DashboardController extends Controller
{
    /**
     * Estados disponibles para clasificar las solicitudes PQRSD.
     *
     * @var array<int, string>
     */
    private const PQRSD_STATUSES = ['radicado', 'en_tramite', 'respondido', 'archivado'];

    /**
     * Tipos de solicitudes PQRSD registrados en el sistema.
     *
     * @var array<int, string>
     */
    private const PQRSD_TYPES = ['peticion', 'queja', 'reclamo', 'sugerencia', 'denuncia'];

    /**
     * Estados disponibles para las páginas institucionales.
     *
     * @var array<int, string>
     */
    private const PAGE_STATUSES = ['draft', 'published', 'archived'];

    /**
     * Estados de vigencia disponibles para los documentos institucionales.
     *
     * @var array<int, string>
     */
    private const DOCUMENT_VALIDITY = ['vigente', 'derogada', 'modificada'];

    /**
     * Tipos de sección disponibles para estructurar el contenido institucional.
     *
     * @var array<int, string>
     */
    private const SECTION_TYPES = ['banner', 'text_image', 'news', 'links_cards', 'contact_pqrsd', 'documents', 'logos_carousel', 'documents_catalog'];

    /**
     * Obtener las estadísticas generales del panel administrativo.
     *
     * Consulta los agregados estadísticos de los módulos autorizados para
     * el usuario autenticado. La respuesta contiene únicamente las claves
     * correspondientes a los permisos que dicho usuario posee.
     *
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @param Request $request Solicitud HTTP con el usuario autenticado.
     * @return \Illuminate\Http\JsonResponse Respuesta JSON con las estadísticas autorizadas.
     */
    public function stats(Request $request): JsonResponse
    {
        $user = $request->user();
        $data = [];

        if ($user->can('pqrsd.view')) {
            $data['pqrsd'] = $this->pqrsdStats();
        }
        if ($user->can('pages.view')) {
            $data['pages'] = $this->pageStats();
        }
        if ($user->can('sections.manage')) {
            $data['sections'] = $this->sectionStats();
        }
        if ($user->can('menus.manage')) {
            $data['menus'] = $this->menuStats();
        }
        if ($user->can('categories.manage')) {
            $data['categories'] = $this->categoryStats();
        }
        if ($user->can('documents.view')) {
            $data['documents'] = $this->documentStats();
        }
        if ($user->can('media.view')) {
            $data['media'] = $this->mediaStats();
        }
        if ($user->can('users.manage')) {
            $data['users'] = $this->userStats();
        }
        if ($user->can('roles.manage')) {
            $data['roles'] = $this->roleStats();
        }
        if ($user->can('notifications.manage')) {
            $data['notifications'] = $this->notificationStats();
        }
        if ($user->can('footer_logos.manage')) {
            $data['footer_logos'] = $this->footerLogoStats();
        }
        if ($user->can('audit.view')) {
            $data['audit'] = $this->auditStats();
        }

        return response()->json(['data' => $data]);
    }

    /**
     * Obtener las estadísticas de las solicitudes PQRSD.
     *
     * Calcula el total de solicitudes no eliminadas, su distribución por
     * estado y tipo, y la tendencia diaria de creación de los últimos 30 días.
     *
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return array<string, mixed> Estadísticas de solicitudes PQRSD.
     */
    private function pqrsdStats(): array
    {
        $byStatus = DB::table('pqrsd')->whereNull('deleted_at')
            ->selectRaw('status, COUNT(*) as count')->groupBy('status')->pluck('count', 'status');

        $byType = DB::table('pqrsd')->whereNull('deleted_at')
            ->selectRaw('pqrsd_type, COUNT(*) as count')->groupBy('pqrsd_type')->pluck('count', 'pqrsd_type');

        return [
            'total' => (int) DB::table('pqrsd')->whereNull('deleted_at')->count(),
            'by_status' => $this->fillCounts(self::PQRSD_STATUSES, $byStatus),
            'by_type' => $this->fillCounts(self::PQRSD_TYPES, $byType),
            'trend_30d' => $this->dailyTrend('pqrsd', 30),
        ];
    }

    /**
     * Obtener las estadísticas de las páginas institucionales.
     *
     * Calcula el total de páginas no eliminadas y su distribución por estado.
     *
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return array<string, mixed> Estadísticas de páginas institucionales.
     */
    private function pageStats(): array
    {
        $byStatus = DB::table('pages')->whereNull('deleted_at')
            ->selectRaw('status, COUNT(*) as count')->groupBy('status')->pluck('count', 'status');

        return [
            'total' => (int) DB::table('pages')->whereNull('deleted_at')->count(),
            'by_status' => $this->fillCounts(self::PAGE_STATUSES, $byStatus),
        ];
    }

    /**
     * Obtener las estadísticas de las secciones de contenido.
     *
     * Calcula el total de secciones no eliminadas y su distribución por tipo.
     *
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return array<string, mixed> Estadísticas de secciones de contenido.
     */
    private function sectionStats(): array
    {
        $byType = DB::table('sections')->whereNull('deleted_at')
            ->selectRaw('type, COUNT(*) as count')->groupBy('type')->pluck('count', 'type');

        return [
            'total' => (int) DB::table('sections')->whereNull('deleted_at')->count(),
            'by_type' => $this->fillCounts(self::SECTION_TYPES, $byType),
        ];
    }

    /**
     * Obtener las estadísticas de los menús y sus elementos.
     *
     * Calcula el total de menús, elementos principales, subelementos y la
     * distribución de elementos activos e inactivos.
     *
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return array<string, int> Estadísticas de menús y elementos asociados.
     */
    private function menuStats(): array
    {
        $totalMenus = DB::table('menus')->count();
        $totalItems = DB::table('menu_items')->count();
        $topLevel = DB::table('menu_items')->whereNull('parent_id')->count();
        $active = DB::table('menu_items')->where('is_active', true)->count();

        return [
            'total_menus' => (int) $totalMenus,
            'total_items' => (int) $totalItems,
            'top_level_items' => (int) $topLevel,
            'sub_items' => (int) ($totalItems - $topLevel),
            'active_items' => (int) $active,
            'inactive_items' => (int) ($totalItems - $active),
        ];
    }

    /**
     * Obtener el total de categorías registradas.
     *
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return array<string, int> Cantidad total de categorías.
     */
    private function categoryStats(): array
    {
        return [
            'total' => (int) DB::table('categories')->count(),
        ];
    }

    /**
     * Obtener las estadísticas de los roles y sus permisos asociados.
     *
     * Calcula el total de roles, el total de permisos registrados y la
     * cantidad de permisos asociados a cada rol, ordenada de mayor a menor.
     *
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return array<string, mixed> Estadísticas de roles y permisos.
     */
    private function roleStats(): array
    {
        $byPermissionCount = DB::table('roles')
            ->leftJoin('role_has_permissions', 'role_has_permissions.role_id', '=', 'roles.id')
            ->selectRaw('roles.name as role, COUNT(role_has_permissions.permission_id) as count')
            ->groupBy('roles.id', 'roles.name')
            ->orderByDesc('count')
            ->get();

        return [
            'total' => (int) DB::table('roles')->count(),
            'total_permissions' => (int) DB::table('permissions')->count(),
            'by_permission_count' => $byPermissionCount->map(fn($r) => ['key' => $r->role, 'count' => (int) $r->count])->all(),
        ];
    }

    /**
     * Obtener las estadísticas de los documentos institucionales.
     *
     * Calcula el total de documentos no eliminados y su distribución según
     * su estado de vigencia.
     *
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return array<string, mixed> Estadísticas de documentos institucionales.
     */
    private function documentStats(): array
    {
        $byValidity = DB::table('documents')->whereNull('deleted_at')
            ->selectRaw('validity, COUNT(*) as count')->groupBy('validity')->pluck('count', 'validity');

        return [
            'total' => (int) DB::table('documents')->whereNull('deleted_at')->count(),
            'by_validity' => $this->fillCounts(self::DOCUMENT_VALIDITY, $byValidity),
        ];
    }

    /**
     * Obtener las estadísticas de los usuarios del sistema.
     *
     * Calcula el total de usuarios no eliminados, su distribución por estado
     * de actividad y la cantidad de usuarios asociados a cada rol.
     *
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return array<string, mixed> Estadísticas de usuarios y roles.
     */
    private function userStats(): array
    {
        $total = DB::table('users')->whereNull('deleted_at')->count();
        $active = DB::table('users')->whereNull('deleted_at')->where('is_active', true)->count();

        $byRole = DB::table('model_has_roles')
            ->join('roles', 'roles.id', '=', 'model_has_roles.role_id')
            ->where('model_has_roles.model_type', User::class)
            ->selectRaw('roles.name as role, COUNT(*) as count')
            ->groupBy('roles.name')
            ->orderByDesc('count')
            ->get();

        return [
            'total' => (int) $total,
            'active' => (int) $active,
            'inactive' => (int) ($total - $active),
            'by_role' => $byRole->map(fn($r) => ['key' => $r->role, 'count' => (int) $r->count])->all(),
        ];
    }

    /**
     * Obtener las estadísticas de las notificaciones.
     *
     * Calcula el total de notificaciones no eliminadas y su distribución
     * entre notificaciones activas e inactivas.
     *
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return array<string, int> Estadísticas de notificaciones.
     */
    private function notificationStats(): array
    {
        $total = DB::table('notifications')->whereNull('deleted_at')->count();
        $active = DB::table('notifications')->whereNull('deleted_at')->where('is_active', true)->count();

        return [
            'total' => (int) $total,
            'active' => (int) $active,
            'inactive' => (int) ($total - $active),
        ];
    }

    /**
     * Obtener las estadísticas de los logotipos del pie de página.
     *
     * Calcula el total de logotipos no eliminados y su distribución entre
     * los que están visibles y los que están ocultos.
     *
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return array<string, int> Estadísticas de logotipos del pie de página.
     */
    private function footerLogoStats(): array
    {
        $total = DB::table('footer_logos')->whereNull('deleted_at')->count();
        $visible = DB::table('footer_logos')->whereNull('deleted_at')->where('is_visible', true)->count();

        return [
            'total' => (int) $total,
            'visible' => (int) $visible,
            'hidden' => (int) ($total - $visible),
        ];
    }

    /**
     * Obtener las estadísticas de los registros de auditoría.
     *
     * Calcula la tendencia diaria de los últimos 14 días y el total de
     * registros creados durante los últimos 30 días.
     *
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return array<string, mixed> Estadísticas de auditoría.
     */
    private function auditStats(): array
    {
        return [
            'trend_14d' => $this->dailyTrend('audit_logs', 14, false),
            'total_last_30d' => (int) DB::table('audit_logs')
                ->where('created_at', '>=', Carbon::now()->subDays(30))
                ->count(),
        ];
    }

    /**
     * Obtener el total de archivos multimedia registrados.
     *
     * Excluye los registros que tengan una fecha de eliminación.
     *
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return array<string, int> Cantidad total de archivos multimedia.
     */
    private function mediaStats(): array
    {
        return [
            'total' => (int) DB::table('media')->whereNull('deleted_at')->count(),
        ];
    }

    /**
     * Completar los conteos de un catálogo fijo con valores predeterminados.
     *
     * Garantiza que todas las claves definidas estén presentes en el resultado,
     * incluso cuando no existan registros para alguna de ellas. Los valores
     * ausentes se completan con cero y se conserva el orden del catálogo.
     *
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @param array<int, string> $keys Claves del catálogo que se deben incluir.
     * @param Collection $counted Conteos existentes indexados por clave.
     * @return array<int, array{key: string, count: int}> Conteos completos del catálogo.
     */
    private function fillCounts(array $keys, Collection $counted): array
    {
        return collect($keys)->map(fn($key) => [
            'key' => $key,
            'count' => (int) ($counted[$key] ?? 0),
        ])->all();
    }

    /**
     * Construir una serie diaria continua para las gráficas de tendencia.
     *
     * Consulta los registros creados durante el período indicado y genera
     * una entrada por cada día, incluyendo los días sin registros con un
     * conteo de cero. Permite excluir el filtro de eliminación lógica cuando
     * la tabla consultada no requiere dicha condición.
     *
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @param string $table Nombre de la tabla que se consultará.
     * @param int $days Cantidad de días que conforman la serie.
     * @param bool $softDeletes Indica si se deben excluir registros eliminados lógicamente.
     * @return array<int, array{date: string, count: int}> Serie diaria de fechas y conteos.
     */
    private function dailyTrend(string $table, int $days, bool $softDeletes = true): array
    {
        $start = Carbon::now()->subDays($days - 1)->startOfDay();

        $builder = DB::table($table)
            ->selectRaw('DATE(created_at) as date, COUNT(*) as count')
            ->where('created_at', '>=', $start)
            ->groupBy('date');

        if ($softDeletes) {
            $builder->whereNull('deleted_at');
        }

        $counted = $builder->pluck('count', 'date');

        $out = [];
        for ($i = 0; $i < $days; $i++) {
            $date = $start->copy()->addDays($i)->toDateString();
            $out[] = ['date' => $date, 'count' => (int) ($counted[$date] ?? 0)];
        }

        return $out;
    }
}
