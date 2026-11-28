<?php

declare(strict_types=1);

namespace App\Models;

use Laravel\Sanctum\PersonalAccessToken as SanctumToken;

/**
 * Sanctum writes last_used_at on every authenticated request: one more query
 * each time, waited on before the response. Once a minute says the same.
 */
class PersonalAccessToken extends SanctumToken
{
    public function save(array $options = []): bool
    {
        $dirty = array_keys($this->getDirty());
        $onlyLastUsed = $this->exists && array_diff($dirty, ['last_used_at', 'updated_at']) === [];
        $recent = $this->getOriginal('last_used_at') !== null
            && $this->asDateTime($this->getOriginal('last_used_at'))->gt(now()->subMinute());

        if ($onlyLastUsed && $recent) {
            $this->syncOriginal();

            return true;
        }

        return parent::save($options);
    }
}
