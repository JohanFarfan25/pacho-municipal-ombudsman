<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    private const OLD = 'Los tiempos de respuesta son de máximo <strong>10 días hábiles</strong>';

    private const NEW = 'Los tiempos de respuesta son de máximo <strong>15 días hábiles</strong>';

    /**
     * Unifica el plazo de respuesta que informa la página de Transparencia con
     * el que el sistema informa en la constancia de PQRSD: 15 días hábiles
     * (art. 14 de la Ley 1755 de 2015). Solo cambia el texto si aún conserva la
     * redacción original, para no sobrescribir ediciones hechas desde el CMS.
     *
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     */
    public function up(): void
    {
        $this->replace(self::OLD, self::NEW);
    }

    public function down(): void
    {
        $this->replace(self::NEW, self::OLD);
    }

    private function replace(string $from, string $to): void
    {
        DB::table('section_contents')
            ->where('content_type', 'text')
            ->get(['id', 'payload'])
            ->each(function ($row) use ($from, $to) {
                $payload = json_decode($row->payload, true);
                $body = $payload['body'] ?? null;
                if (! is_string($body) || ! str_contains($body, $from)) {
                    return;
                }
                $payload['body'] = str_replace($from, $to, $body);
                DB::table('section_contents')->where('id', $row->id)->update([
                    'payload' => json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                    'updated_at' => now(),
                ]);
            });
    }
};
