<?php

namespace App\Http\Requests\Cms;

use Illuminate\Foundation\Http\FormRequest;

class StoreNotificationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'title' => ['nullable', 'string', 'max:150'],
            'message' => ['required', 'string'],
            'type' => ['required', 'in:info,alert,error'],
            'size' => ['required', 'in:small,medium,large'],
            'image_url' => ['nullable', 'string', 'max:255'],
            'target_path' => ['nullable', 'string', 'max:255'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date', 'after_or_equal:starts_at'],
            'is_active' => ['boolean'],
        ];
    }

    public function messages(): array
    {
        return [
            'type.in' => 'El tipo debe ser info, alert o error.',
            'size.in' => 'El tamaño debe ser small, medium o large.',
            'ends_at.after_or_equal' => 'La fecha final no puede ser anterior a la fecha de inicio.',
        ];
    }
}
