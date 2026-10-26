<?php

namespace App\Http\Requests\Pqrsd;

use Illuminate\Foundation\Http\FormRequest;

class QueryPqrsdRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'filing_number' => ['required', 'string', 'max:50'],
            'security_hash' => ['nullable', 'string', 'max:64'],
            'id_number' => ['nullable', 'string', 'max:50'],
        ];
    }

    public function withValidator($validator)
    {
        $validator->after(function ($v) {
            if (! $this->input('security_hash') && ! $this->input('id_number')) {
                $v->errors()->add(
                    'security_token',
                    'Para consultar el estado de la PQRSD debe ingresar el código de seguridad (token) de la radicación o el número de documento del solicitante.'
                );
            }
        });
    }

    public function messages(): array
    {
        return [
            'filing_number.required' => 'El número de radicado oficial es obligatorio.',
        ];
    }
}
