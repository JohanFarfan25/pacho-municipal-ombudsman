<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Str;

class Page extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'title',
        'slug',
        'summary',
        'status',
        'order',
        'meta_title',
        'meta_description',
        'published_at',
        'created_by',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'published_at' => 'datetime',
            'order' => 'integer',
        ];
    }

    public function sections()
    {
        return $this->hasMany(Section::class)->orderBy('order');
    }

    public function creator()
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function updater()
    {
        return $this->belongsTo(User::class, 'updated_by');
    }

    public function menuItems()
    {
        return $this->hasMany(MenuItem::class, 'page_id');
    }

    public function documents()
    {
        return $this->hasMany(Document::class);
    }

    protected static function booted(): void
    {
        // Un ítem de menú vinculado a esta página deriva su URL del slug; si el
        // slug cambia, el enlace del navbar debe seguir apuntando al lugar correcto.
        // Un ítem de submenú anida bajo el segmento de su padre (/padre/slug);
        // uno de nivel superior navega directo a la página (/slug).
        static::updated(function (Page $page) {
            if ($page->wasChanged('slug')) {
                foreach ($page->menuItems()->with('parent')->get() as $item) {
                    $prefix = $item->parent ? Str::slug($item->parent->title) . '/' : '';
                    $item->update(['url' => "/{$prefix}{$page->slug}"]);
                }
            }
        });
    }

    /**
     * Scope para páginas visibles en el portal público institucional
     */
    public function scopePublished($query)
    {
        return $query->where('status', 'published')
            ->whereNotNull('published_at')
            ->where('published_at', '<=', now());
    }
}