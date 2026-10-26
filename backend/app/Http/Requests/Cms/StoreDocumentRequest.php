<?php

namespace App\Http\Requests\Cms;

use Illuminate\Foundation\Http\FormRequest;

class StoreDocumentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'file' => ['required', 'file', 'mimes:pdf,docx,xlsx', 'max:20480'],
            'norm_type' => ['nullable', 'string', 'max:100'],
            'expedition_date' => ['nullable', 'date'],
            'publication_date' => ['nullable', 'date'],
            'validity' => ['nullable', 'in:vigente,derogada,modificada'],
            'page_id' => ['nullable', 'exists:pages,id'],
        ];
    }

    public function messages(): array
    {
        return [
            'file.required' => 'Debe adjuntar un archivo de documento oficial.',
            'file.mimes' => 'El formato debe ser PDF, DOCX o XLSX.',
            'file.max' => 'El archivo no debe superar los 20 MB.',
            'validity.in' => 'La vigencia debe ser: vigente, derogada o modificada.',
        ];
    }
}
