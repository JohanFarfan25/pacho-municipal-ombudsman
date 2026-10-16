<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Document extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'title',
        'description',
        'file_path',
        'file_format',
        'file_size',
        'norm_type',
        'expedition_date',
        'publication_date',
        'validity',
        'uploaded_by',
        'page_id',
    ];

    protected function casts(): array
    {
        return [
            'file_size' => 'integer',
            'expedition_date' => 'date',
            'publication_date' => 'date',
        ];
    }

    protected $appends = ['download_url'];

    public function getDownloadUrlAttribute(): string
    {
        return asset('storage/' . $this->file_path);
    }

    public function uploader()
    {
        return $this->belongsTo(User::class, 'uploaded_by');
    }

    public function page()
    {
        return $this->belongsTo(Page::class);
    }
}