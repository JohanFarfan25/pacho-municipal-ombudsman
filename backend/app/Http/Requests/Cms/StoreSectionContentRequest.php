<?php

namespace App\Http\Requests\Cms;

use Illuminate\Foundation\Http\FormRequest;

class StoreSectionContentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'content_type' => ['required', 'in:text,image,news_item,card_link,normative_document,logo_link'],
            'payload' => ['required', 'array'],
            'order' => ['nullable', 'integer', 'min:0'],
        ];
    }

    public function messages(): array
    {
        return [
            'content_type.in' => 'El tipo de contenido debe ser: text, image, news_item, card_link, normative_document o logo_link.',
            'payload.required' => 'El payload estructurado es obligatorio.',
            'payload.array' => 'El payload debe ser un objeto/arreglo JSON válido.',
        ];
    }
}
