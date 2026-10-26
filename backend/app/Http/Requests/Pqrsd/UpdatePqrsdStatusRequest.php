<?php

namespace App\Http\Requests\Pqrsd;

use Illuminate\Foundation\Http\FormRequest;

class UpdatePqrsdStatusRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'status' => ['required', 'in:radicado,en_tramite,respondido,archivado'],
            'response_notes' => ['nullable', 'string', 'max:5000'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ];
    }

    /**
     * Un radicado solo puede quedar "respondido" si existe la respuesta oficial
     * (response_notes), porque es lo que el ciudadano ve en la consulta pública.
     */
    public function withValidator($validator): void
    {
        $validator->after(function ($v) {
            if ($this->input('status') !== 'respondido' || $this->filled('response_notes')) {
                return;
            }

            $pqrsd = $this->route('pqrsd');
            if (! $pqrsd || blank($pqrsd->response_notes)) {
                $v->errors()->add(
                    'response_notes',
                    'Para marcar el radicado como respondido debe registrar la respuesta oficial al ciudadano.'
                );
            }
        });
    }

    public function messages(): array
    {
        return [
            'status.required' => 'El nuevo estado institucional es obligatorio.',
            'status.in' => 'El estado debe ser: radicado, en_tramite, respondido o archivado.',
        ];
    }
}
