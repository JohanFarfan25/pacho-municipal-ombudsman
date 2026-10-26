<?php

namespace App\Http\Requests\Cms;

use Illuminate\Foundation\Http\FormRequest;

class StoreFooterLogoRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'title' => ['required', 'string', 'max:255'],
            'link_url' => ['required', 'string', 'max:255'],
            'image_url' => ['required', 'string', 'max:255'],
            'media_id' => ['nullable', 'integer', 'exists:media,id'],
            'order' => ['nullable', 'integer', 'min:0'],
            'is_visible' => ['boolean'],
        ];
    }
}
