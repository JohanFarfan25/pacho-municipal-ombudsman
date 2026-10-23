<?php

namespace App\Http\Requests\Cms;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdatePageRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $pageId = $this->route('page') instanceof \App\Models\Page
            ? $this->route('page')->id
            : $this->route('page');

        return [
            'title' => ['sometimes', 'required', 'string', 'max:255'],
            'slug' => [
                'sometimes',
                'required',
                'string',
                'max:255',
                Rule::unique('pages')->ignore($pageId),
                'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/',
            ],
            'summary' => ['nullable', 'string'],
            'status' => ['nullable', 'in:draft,published,archived'],
            'order' => ['nullable', 'integer', 'min:0'],
            'meta_title' => ['nullable', 'string', 'max:255'],
            'meta_description' => ['nullable', 'string', 'max:500'],
        ];
    }

    public function messages(): array
    {
        return [
            'slug.regex' => 'El slug debe contener únicamente letras minúsculas, números y guiones (formato URL amigable).',
            'slug.unique' => 'Ya existe una página registrada con este slug.',
        ];
    }
}
