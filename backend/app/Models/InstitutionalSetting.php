<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class InstitutionalSetting extends Model
{
    use HasFactory;

    /**
     * Claves que el portal público puede leer (GET /api/public/settings).
     * Una clave nueva queda privada hasta que se agregue aquí.
     */
    public const PUBLIC_KEYS = [
        'entity_name',
        'entity_display_name',
        'entity_short_name',
        'entity_nit',
        'entity_description',
        'entity_tagline',
        'logo_url',
        'logo_alt_text',
        'favicon_url',
        'personero_name',
        'personero_title',
        'address',
        'municipality',
        'postal_code',
        'phone',
        'email_contact',
        'email_notifications',
        'phone_switchboard',
        'phone_mobile',
        'phone_toll_free',
        'phone_anticorruption',
        'office_hours',
        'facebook_url',
        'instagram_url',
        'x_url',
        'youtube_url',
        'tiktok_url',
        'official_domain',
        'open_data_portal_url',
        'visual_identity_resolution',
        'resolution_badge',
        'compliance_text',
    ];

    /**
     * Claves que deben ser una URL http(s) válida cuando tienen valor.
     */
    public const URL_KEYS = [
        'logo_url',
        'favicon_url',
        'facebook_url',
        'instagram_url',
        'x_url',
        'youtube_url',
        'tiktok_url',
        'official_domain',
        'open_data_portal_url',
    ];

    /**
     * Claves que deben ser un correo válido cuando tienen valor.
     */
    public const EMAIL_KEYS = [
        'email_contact',
        'email_notifications',
    ];

    protected $fillable = [
        'key',
        'value',
    ];

    /**
     * Obtener valor de configuración por clave con valor por defecto
     */
    public static function get(string $key, ?string $default = null): ?string
    {
        $setting = static::where('key', $key)->first();
        return $setting ? $setting->value : $default;
    }

    /**
     * Establecer o actualizar valor de configuración
     */
    public static function set(string $key, ?string $value): self
    {
        return static::updateOrCreate(
            ['key' => $key],
            ['value' => $value]
        );
    }
}