<?php

namespace App\Http\Requests\Rbac;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Spatie\Permission\Models\Role;

class UpdateRoleRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * Define las reglas de validación para la actualización de un rol.
     * @author Johan Alexander Farfán Sierra <johanfarfan25@gmail.com>
     * @return array
     */
    public function rules(): array
    {
        $role = $this->route('role');
        $roleId = $role instanceof Role ? $role->id : $role;

        return [
            'name' => ['sometimes', 'required', 'string', 'max:125', Rule::unique('roles', 'name')->ignore($roleId)],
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