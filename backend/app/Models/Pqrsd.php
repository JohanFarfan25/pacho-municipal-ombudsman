<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Pqrsd extends Model
{
    use HasFactory, SoftDeletes;

    protected $table = 'pqrsd';

    protected $fillable = [
        'filing_number',
        'security_hash',
        'applicant_type',
        'id_type',
        'id_number',
        'first_name',
        'last_name',
        'company_name',
        'email',
        'phone',
        'address',
        'pqrsd_type',
        'subject',
        'description',
        'attached_file_path',
        'data_consent_at',
        'status',
        'response_notes',
        'responded_at',
    ];

    protected $appends = ['applicant_full_name'];

    protected function casts(): array
    {
        return [
            'responded_at' => 'datetime',
            'data_consent_at' => 'datetime',
        ];
    }

    public function logs()
    {
        return $this->hasMany(PqrsdLog::class, 'pqrsd_id')->orderBy('created_at', 'desc');
    }

    public function getApplicantFullNameAttribute(): string
    {
        if ($this->applicant_type === 'anonimo') {
            return 'Anónimo';
        }
        if ($this->applicant_type === 'juridica') {
            return $this->company_name ?? 'Persona Jurídica';
        }
        return trim("{$this->first_name} {$this->last_name}");
    }
}
