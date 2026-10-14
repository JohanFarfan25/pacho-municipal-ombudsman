<?php

namespace App\Http\Requests\Rbac;

use Illuminate\Foundation\Http\FormRequest;

class StoreRoleRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * Define las reglas de validación para la creación de un rol.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return array
     */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:125', 'unique:roles,name'],
            'permissions' => ['array'],
            'permissions.*' => ['string', 'exists:permissions,name'],
        ];
    }

    public function messages(): array
    {
        return [
            'name.unique' => 'Ya existe un rol registrado con este nombre.',
            'permissions.*.exists' => 'Uno o más permisos seleccionados no existen en el catálogo del sistema.',
        ];
    }
}