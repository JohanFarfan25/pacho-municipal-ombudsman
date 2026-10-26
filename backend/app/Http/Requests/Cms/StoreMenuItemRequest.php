<?php

namespace App\Http\Requests\Cms;

use App\Models\MenuItem;
use Illuminate\Foundation\Http\FormRequest;

class StoreMenuItemRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $menuId = $this->route('menu') instanceof \App\Models\Menu
            ? $this->route('menu')->id
            : $this->route('menu');

        return [
            'title' => ['required', 'string', 'max:150'],
            'url' => ['required_without:page_id', 'nullable', 'string', 'max:500'],
            'page_id' => ['required_without:url', 'nullable', 'exists:pages,id'],
            'parent_id' => [
                'nullable',
                'exists:menu_items,id',
                function ($attribute, $value, $fail) use ($menuId) {
                    if ($value) {
                        $parent = MenuItem::find($value);
                        if (! $parent) {
                            $fail('El ítem superior no existe.');
                            return;
                        }

                        // Verificar que pertenezca al mismo menú
                        if ($menuId && $parent->menu_id != $menuId) {
                            $fail('El ítem superior debe pertenecer al mismo menú.');
                            return;
                        }

                        // RESTRICCIÓN NORMATIVA: Profundidad máxima de 2 niveles
                        if ($parent->parent_id !== null) {
                            $fail('La estructura jerárquica de menús permite un máximo de dos (2) niveles de profundidad.');
                        }
                    }
                },
            ],
            'target' => ['nullable', 'in:_self,_blank'],
            'order' => ['nullable', 'integer', 'min:0'],
            'is_active' => ['boolean'],
        ];
    }

    public function messages(): array
    {
        return [
            'title.required' => 'El título del ítem de menú es obligatorio.',
            'url.required_without' => 'Indica una URL manual o vincula el ítem a una página.',
            'page_id.required_without' => 'Indica una URL manual o vincula el ítem a una página.',
            'target.in' => 'El destino del enlace debe ser _self o _blank.',
        ];
    }
}
