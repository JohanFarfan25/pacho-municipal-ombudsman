<?php

namespace App\Services;

use App\Models\Pqrsd;
use App\Models\PqrsdLog;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class PqrsdService
{
    /**
     * Generar número oficial de radicado consecutivo anual (e.g. PMP-2026-0001).
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     */
    public static function generateFilingNumber(): string
    {
        $year = now(config('app.local_timezone'))->format('Y');
        $prefix = "PMP-{$year}-";

        return DB::transaction(function () use ($prefix, $year) {
            $lastPqrsd = Pqrsd::withTrashed()
                ->where('filing_number', 'like', "{$prefix}%")
                ->orderBy('filing_number', 'desc')
                ->lockForUpdate()
                ->first();

            $consecutive = 1;
            if ($lastPqrsd) {
                $lastNumberStr = substr($lastPqrsd->filing_number, strlen($prefix));
                $lastNumber = intval($lastNumberStr);
                $consecutive = $lastNumber + 1;
            }

            return sprintf('%s%04d', $prefix, $consecutive);
        });
    }

    /**
     * Generar hash de seguridad criptográfico único para consulta ciudadana sin login.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     */
    public static function generateSecurityHash(string $filingNumber): string
    {
        return hash('sha256', $filingNumber . '-' . Str::random(24) . '-' . microtime(true) . '-' . config('app.key'));
    }

    /**
     * Crear y radicar una PQRSD ciudadana con adjunto y log inicial.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     */
    public static function createPqrsd(array $data, ?UploadedFile $file = null): Pqrsd
    {
        // El consecutivo se calcula y se inserta dentro de la misma transacción:
        // así el bloqueo de lockForUpdate se mantiene hasta que el radicado queda
        // guardado y dos radicaciones simultáneas no pueden obtener el mismo número.
        return DB::transaction(fn() => self::persistPqrsd($data, $file));
    }

    private static function persistPqrsd(array $data, ?UploadedFile $file): Pqrsd
    {
        $filingNumber = self::generateFilingNumber();
        $securityHash = self::generateSecurityHash($filingNumber);

        $filePath = null;
        if ($file) {
            $extension = $file->getClientOriginalExtension();
            $safeFileName = "pqrsd-{$filingNumber}-" . uniqid() . ".{$extension}";
            $filePath = $file->storeAs('pqrsd_attachments', $safeFileName, 'local');
        }

        $pqrsd = Pqrsd::create([
            'filing_number' => $filingNumber,
            'security_hash' => $securityHash,
            'applicant_type' => $data['applicant_type'],
            'id_type' => $data['id_type'] ?? null,
            'id_number' => $data['id_number'] ?? null,
            'first_name' => $data['first_name'] ?? null,
            'last_name' => $data['last_name'] ?? null,
            'company_name' => $data['company_name'] ?? null,
            'email' => $data['email'] ?? null,
            'phone' => $data['phone'] ?? null,
            'address' => $data['address'] ?? null,
            'pqrsd_type' => $data['pqrsd_type'],
            'subject' => $data['subject'],
            'description' => $data['description'],
            'attached_file_path' => $filePath,
            'data_consent_at' => now(),
            'status' => 'radicado',
        ]);

        // Registrar log histórico inicial
        PqrsdLog::create([
            'pqrsd_id' => $pqrsd->id,
            'user_id' => null, // Radicado por la ciudadanía
            'action' => 'radicado_creado',
            'previous_status' => null,
            'new_status' => 'radicado',
            'notes' => 'Recepción y radicación automática a través del portal web institucional.',
            'created_at' => now(),
        ]);

        return $pqrsd;
    }

    /**
     * Actualizar estado institucional y registrar trazabilidad histórica.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     */
    public static function updateStatus(
        Pqrsd $pqrsd,
        string $newStatus,
        ?string $notes = null,
        ?string $responseNotes = null,
        ?int $userId = null
    ): Pqrsd {
        $oldStatus = $pqrsd->status;
        $pqrsd->status = $newStatus;

        if ($responseNotes !== null) {
            $pqrsd->response_notes = $responseNotes;
        }

        if ($newStatus === 'respondido' && ! $pqrsd->responded_at) {
            $pqrsd->responded_at = now();
        }

        $pqrsd->save();

        // Trazabilidad específica de PQRSD (pqrsd_logs)
        PqrsdLog::create([
            'pqrsd_id' => $pqrsd->id,
            'user_id' => $userId ?? auth()->id(),
            'action' => 'cambio_estado',
            'previous_status' => $oldStatus,
            'new_status' => $newStatus,
            'notes' => $notes ?? $responseNotes,
            'created_at' => now(),
        ]);

        // Trazabilidad general administrativa (audit_logs)
        AuditService::log(
            action: 'pqrsd.status_updated',
            modelType: Pqrsd::class,
            modelId: $pqrsd->id,
            oldValues: ['status' => $oldStatus],
            newValues: ['status' => $newStatus, 'responded_at' => $pqrsd->responded_at]
        );

        return $pqrsd;
    }

    /**
     * Obtener los plazos legales de respuesta según la normativa colombiana (Ley 1755 de 2015).
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     */
    public static function getResponseTerms(string $type): array
    {
        return match ($type) {
            'peticion' => [
                'days' => 15,
                'term' => '15 días hábiles siguientes a la radicación (Artículo 14 Ley 1755 de 2015).',
            ],
            'queja', 'reclamo' => [
                'days' => 15,
                'term' => '15 días hábiles siguientes a la radicación.',
            ],
            'denuncia' => [
                'days' => 15,
                'term' => '15 días hábiles para dar trámite o traslado a la autoridad competente.',
            ],
            'sugerencia' => [
                'days' => 15,
                'term' => '15 días hábiles para estudio de mérito institucional.',
            ],
            default => [
                'days' => 15,
                'term' => '15 días hábiles.',
            ],
        };
    }
}
