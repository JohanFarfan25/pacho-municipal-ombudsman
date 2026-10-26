<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class PqrsdLog extends Model
{
    use HasFactory;

    public $timestamps = false;

    protected $fillable = [
        'pqrsd_id',
        'user_id',
        'action',
        'previous_status',
        'new_status',
        'notes',
        'created_at',
    ];

    protected function casts(): array
    {
        return [
            'created_at' => 'datetime',
        ];
    }

    public function pqrsd()
    {
        return $this->belongsTo(Pqrsd::class, 'pqrsd_id');
    }

    public function user()
    {
        return $this->belongsTo(User::class, 'user_id');
    }
}
