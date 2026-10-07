<?php

declare(strict_types=1);

namespace App\Http\Requests\Branch;

/**
 * Same as StoreBranchRequest minus the code: it prefixes every invoice
 * number the branch has issued, so it's fixed once the branch exists. A
 * code sent anyway (e.g. the edit form posting its whole state) is simply
 * dropped from the validated data rather than rejected.
 */
class UpdateBranchRequest extends StoreBranchRequest
{
    protected function codeRules(): array
    {
        return ['exclude'];
    }
}
