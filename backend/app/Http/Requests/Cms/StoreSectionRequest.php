<?php

namespace App\Http\Requests\Cms;

use Illuminate\Foundation\Http\FormRequest;

class StoreSectionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'type' => ['required', 'in:banner,text_image,news,links_cards,contact_pqrsd,documents,logos_carousel,documents_catalog'],
            'layout' => ['nullable', 'in:100,50_50,33_33_33'],
            'title' => ['nullable', 'string', 'max:255'],
            'order' => ['nullable', 'integer', 'min:0'],
            'is_visible' => ['boolean'],
        ];
    }

    public function messages(): array
    {
        return [
            'type.in' => 'El tipo de sección debe ser uno de los tipos acotados permitidos: banner, text_image, news, links_cards, contact_pqrsd, documents, logos_carousel, documents_catalog.',
            'layout.in' => 'El layout debe ser 100, 50_50 o 33_33_33.',
        ];
    }
}
