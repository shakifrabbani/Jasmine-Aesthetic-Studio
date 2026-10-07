<?php

use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| API Routes
|--------------------------------------------------------------------------
|
| This file only wires up versions — it never defines an endpoint itself.
| Bumping the API means adding routes/api/v2.php and including it below,
| so v1 keeps serving existing clients (the website, admin panel, and any
| mobile app) unchanged while v2 rolls out.
|
*/

Route::prefix('v1')->name('api.v1.')->group(base_path('routes/api/v1.php'));
