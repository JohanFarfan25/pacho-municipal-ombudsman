export interface PasswordRequirement {
  label: string;
  test: (value: string) => boolean;
}

// Debe reflejar exactamente la política del backend (App\Support\PasswordRules):
// mínimo 8 caracteres, con letras, números y al menos una mayúscula.
export const PASSWORD_REQUIREMENTS: PasswordRequirement[] = [
  { label: 'Mínimo 8 caracteres', test: (v) => v.length >= 8 },
  { label: 'Al menos una mayúscula', test: (v) => /[A-Z]/.test(v) },
  { label: 'Al menos una minúscula', test: (v) => /[a-z]/.test(v) },
  { label: 'Al menos un número', test: (v) => /\d/.test(v) },
];

export const isPasswordValid = (value: string): boolean =>
  PASSWORD_REQUIREMENTS.every((r) => r.test(value));