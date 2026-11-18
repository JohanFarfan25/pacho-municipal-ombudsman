<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Pqrsd\QueryPqrsdRequest;
use App\Http\Requests\Pqrsd\StorePqrsdRequest;
use App\Http\Requests\Pqrsd\UpdatePqrsdStatusRequest;
use App\Models\Pqrsd;
use App\Services\AuditService;
use App\Services\PqrsdService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class PqrsdController extends Controller
{
    /**
     * Radicación pública de PQRSD ciudadana con generación de radicado oficial.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @param \Illuminate\Http\Request $request
     * @return \Illuminate\Http\JsonResponse
     */
    public function store(StorePqrsdRequest $request): JsonResponse
    {
        $pqrsd = PqrsdService::createPqrsd(
            $request->validated(),
            $request->file('attached_file')
        );

        $terms = PqrsdService::getResponseTerms($pqrsd->pqrsd_type);

        return response()->json([
            'message' => 'Su PQRSD ha sido radicada formalmente ante la Personería Municipal de Pacho.',
            'constancia' => [
                'filing_number' => $pqrsd->filing_number,
                'security_hash' => $pqrsd->security_hash,
                'filing_date' => self::localDateTime($pqrsd->created_at),
                'pqrsd_type' => $pqrsd->pqrsd_type,
                'subject' => $pqrsd->subject,
                'applicant_name' => $pqrsd->applicant_full_name,
                'applicant_type' => $pqrsd->applicant_type,
                'status' => $pqrsd->status,
                'legal_response_terms' => $terms['term'],
                'data_consent_at' => self::localDateTime($pqrsd->data_consent_at),
            ],
        ], 201);
    }

    /**
     * Consulta pública del estado de un radicado con validación de seguridad.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @param \Illuminate\Http\Request $request
     * @return \Illuminate\Http\JsonResponse
     */
    public function query(QueryPqrsdRequest $request): JsonResponse
    {
        $filingNumber = $request->input('filing_number');
        $securityHash = $request->input('security_hash');
        $idNumber = $request->input('id_number');

        $pqrsd = Pqrsd::where('filing_number', $filingNumber)->first();

        if (! $pqrsd) {
            return response()->json([
                'message' => 'No se encontró ningún radicado oficial con el número ingresado.',
            ], 404);
        }

        // Validación de seguridad de doble factor: debe coincidir el token o el documento de identidad
        $isAuthorized = false;

        if ($securityHash && hash_equals($pqrsd->security_hash, $securityHash)) {
            $isAuthorized = true;
        }

        if (! $isAuthorized && $idNumber && $pqrsd->id_number === $idNumber) {
            $isAuthorized = true;
        }

        if (! $isAuthorized) {
            return response()->json([
                'message' => 'El código de seguridad o documento de identidad no coincide con los registros del radicado.',
            ], 403);
        }

        $terms = PqrsdService::getResponseTerms($pqrsd->pqrsd_type);

        return response()->json([
            'filing_number' => $pqrsd->filing_number,
            'pqrsd_type' => $pqrsd->pqrsd_type,
            'status' => $pqrsd->status,
            'subject' => $pqrsd->subject,
            'filing_date' => self::localDateTime($pqrsd->created_at),
            'legal_terms' => $terms['term'],
            'responded_at' => self::localDateTime($pqrsd->responded_at),
            'response_notes' => $pqrsd->response_notes,
        ]);
    }

    /**
     * Listado administrativo de PQRSD con filtros por estado y búsqueda.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @param \Illuminate\Http\Request $request
     * @return \Illuminate\Http\JsonResponse
     */
    public function index(Request $request): JsonResponse
    {
        $query = Pqrsd::query()->withCount('logs');

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        if ($request->filled('pqrsd_type')) {
            $query->where('pqrsd_type', $request->input('pqrsd_type'));
        }

        if ($request->filled('applicant_type')) {
            $query->where('applicant_type', $request->input('applicant_type'));
        }

        if ($request->filled('search')) {
            $search = $request->input('search');
            $query->where(function ($q) use ($search) {
                $q->where('filing_number', 'like', "%{$search}%")
                    ->orWhere('id_number', 'like', "%{$search}%")
                    ->orWhere('first_name', 'like', "%{$search}%")
                    ->orWhere('last_name', 'like', "%{$search}%")
                    ->orWhere('company_name', 'like', "%{$search}%")
                    ->orWhere('subject', 'like', "%{$search}%");
            });
        }

        $items = $query->orderBy('created_at', 'desc')
            ->paginate($request->integer('per_page', 20));

        return response()->json($items);
    }

    /**
     * Detalle completo de una PQRSD y su línea de tiempo histórica de logs.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @param Pqrsd $pqrsd
     * @return \Illuminate\Http\JsonResponse
     */
    public function show(Pqrsd $pqrsd): JsonResponse
    {
        $pqrsd->load(['logs.user:id,name']);

        return response()->json(['data' => $pqrsd]);
    }

    /**
     * Descarga del adjunto probatorio de una PQRSD. El archivo vive en el disco
     * privado (fuera de /storage público), así que solo se entrega por aquí,
     * con permiso pqrsd.view y dejando traza de quién lo consultó.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @param Pqrsd $pqrsd
     * @return \Illuminate\Http\JsonResponse
     */
    public function attachment(Pqrsd $pqrsd): StreamedResponse|JsonResponse
    {
        if (! $pqrsd->attached_file_path || ! Storage::disk('local')->exists($pqrsd->attached_file_path)) {
            return response()->json([
                'message' => 'El radicado no tiene un archivo adjunto disponible.',
            ], 404);
        }

        AuditService::log(
            action: 'pqrsd.attachment_downloaded',
            modelType: Pqrsd::class,
            modelId: $pqrsd->id,
            newValues: ['filing_number' => $pqrsd->filing_number]
        );

        return Storage::disk('local')->download($pqrsd->attached_file_path, basename($pqrsd->attached_file_path));
    }

    /**
     * Transición manual de estado por la Secretaría General / Personero.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @param Request $request
     * @param Pqrsd $pqrsd
     * @return \Illuminate\Http\JsonResponse
     */
    public function updateStatus(UpdatePqrsdStatusRequest $request, Pqrsd $pqrsd): JsonResponse
    {
        $updated = PqrsdService::updateStatus(
            pqrsd: $pqrsd,
            newStatus: $request->input('status'),
            notes: $request->input('notes'),
            responseNotes: $request->input('response_notes'),
            userId: auth()->id()
        );

        return response()->json([
            'message' => "Estado del radicado {$pqrsd->filing_number} actualizado a '{$pqrsd->status}'.",
            'data' => $updated->load('logs.user:id,name'),
        ]);
    }

    /**
     * Borrado lógico de PQRSD (SoftDeletes).
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @param Pqrsd $pqrsd
     * @return \Illuminate\Http\JsonResponse
     */
    public function destroy(Pqrsd $pqrsd): JsonResponse
    {
        $filingNumber = $pqrsd->filing_number;
        $pqrsdId = $pqrsd->id;

        $pqrsd->delete();

        AuditService::log(
            action: 'pqrsd.deleted',
            modelType: Pqrsd::class,
            modelId: $pqrsdId,
            oldValues: ['filing_number' => $filingNumber]
        );

        return response()->json([
            'message' => 'Registro de PQRSD archivado lógicamente.',
        ]);
    }

    /**
     * Fecha y hora en la zona horaria legal de Colombia (app.local_timezone),
     * formato "Y-m-d H:i:s". La base de datos guarda en UTC; la constancia y
     * la consulta ciudadana deben mostrar la hora local de radicación.
     */
    private static function localDateTime(?\DateTimeInterface $date): ?string
    {
        return $date
            ? \Illuminate\Support\Carbon::instance($date)->timezone(config('app.local_timezone'))->format('Y-m-d H:i:s')
            : null;
    }
}
