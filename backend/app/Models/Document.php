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

    /**
     * Orden de los listados de documentos: por fecha de expedición, de la más
     * reciente a la más antigua. Los que no tienen fecha de expedición van al
     * final; los empates se resuelven por publicación y luego por creación.
     */
    public function scopeOrderByExpedition($query)
    {
        return $query->orderByRaw('expedition_date IS NULL')
            ->orderByDesc('expedition_date')
            ->orderByDesc('publication_date')
            ->orderByDesc('created_at');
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