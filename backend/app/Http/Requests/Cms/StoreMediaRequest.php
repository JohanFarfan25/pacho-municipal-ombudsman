<?php

namespace App\Http\Requests\Cms;

use Illuminate\Foundation\Http\FormRequest;

class StoreMediaRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'file' => ['required', 'file', 'mimes:jpeg,jpg,png,webp,svg', 'max:5120'],
            'alt_text' => ['required', 'string', 'max:255'],
        ];
    }

    public function messages(): array
    {
        return [
            'file.required' => 'Debe adjuntar un archivo de imagen.',
            'file.mimes' => 'El archivo debe ser una imagen en formato: jpeg, jpg, png, webp o svg.',
            'file.max' => 'El archivo no debe exceder los 5 MB.',
            'alt_text.required' => 'El texto alternativo (alt_text) es obligatorio por directriz de accesibilidad universal WCAG 2.1 nivel AA.',
        ];
    }
}
