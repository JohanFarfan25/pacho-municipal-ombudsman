<?php

namespace App\Http\Requests\Pqrsd;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\ValidationException;

class StorePqrsdRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        // Mecanismo antispam: campo trampa honeypot
        if ($this->filled('website_hp') || $this->filled('honeypot')) {
            throw ValidationException::withMessages([
                'spam' => 'Detección de envío automatizado no permitido.',
            ]);
        }
    }

    public function rules(): array
    {
        $applicantType = $this->input('applicant_type');

        $rules = [
            'applicant_type' => ['required', 'in:natural,juridica,anonimo'],
            'pqrsd_type' => ['required', 'in:peticion,queja,reclamo,sugerencia,denuncia'],
            'subject' => ['required', 'string', 'max:255'],
            'description' => ['required', 'string', 'max:5000'],
            'phone' => ['nullable', 'string', 'max:50'],
            'address' => ['nullable', 'string', 'max:255'],
            'attached_file' => ['nullable', 'file', 'mimes:pdf,jpg,jpeg,png', 'max:10240'],
            // Autorización de tratamiento de datos personales (Ley 1581 de 2012)
            'data_consent' => ['accepted'],
        ];

        if ($applicantType === 'natural') {
            $rules['first_name'] = ['required', 'string', 'max:100'];
            $rules['last_name'] = ['required', 'string', 'max:100'];
            $rules['id_type'] = ['required', 'in:CC,CE,TI,PASAPORTE,OTRO'];
            $rules['id_number'] = ['required', 'string', 'max:50'];
            $rules['email'] = ['required', 'email', 'max:150'];
        } elseif ($applicantType === 'juridica') {
            $rules['company_name'] = ['required', 'string', 'max:150'];
            $rules['id_type'] = ['required', 'in:NIT'];
            $rules['id_number'] = ['required', 'string', 'max:50'];
            $rules['first_name'] = ['required', 'string', 'max:100'];
            $rules['email'] = ['required', 'email', 'max:150'];
        } elseif ($applicantType === 'anonimo') {
            $rules['email'] = ['nullable', 'email', 'max:150'];
        }

        return $rules;
    }

    public function messages(): array
    {
        return [
            'applicant_type.required' => 'Debe seleccionar el tipo de solicitante (natural, jurídica o anónimo).',
            'pqrsd_type.required' => 'Debe seleccionar el tipo de PQRSD (petición, queja, reclamo, sugerencia o denuncia).',
            'subject.required' => 'El asunto de la solicitud es obligatorio.',
            'description.required' => 'La descripción detallada de los hechos o petición es obligatoria.',
            'first_name.required' => 'El nombre del solicitante o representante legal es obligatorio.',
            'last_name.required' => 'Los apellidos del solicitante son obligatorios.',
            'id_number.required' => 'El número de identificación o NIT es obligatorio.',
            'email.required' => 'El correo electrónico es obligatorio para remitir la constancia y respuesta oficial.',
            'attached_file.mimes' => 'El archivo adjunto debe estar en formato PDF, JPG, JPEG o PNG.',
            'attached_file.max' => 'El archivo adjunto no debe superar los 10 MB.',
            'data_consent.accepted' => 'Debe autorizar el tratamiento de sus datos personales para radicar la PQRSD.',
        ];
    }
}
