<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class SectionContent extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'section_id',
        'content_type',
        'payload',
        'order',
    ];

    protected function casts(): array
    {
        return [
            'payload' => 'array',
            'order' => 'integer',
        ];
    }

    public function section()
    {
        return $this->belongsTo(Section::class);
    }
}