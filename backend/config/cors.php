<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Cross-Origin Resource Sharing (CORS) Configuration
    |--------------------------------------------------------------------------
    |
    | Here you may configure your settings for cross-origin resource sharing
    | or "CORS". This determines what cross-origin operations may execute
    | in web browsers. You are free to adjust these settings as needed.
    |
    | To learn more: https://developer.mozilla.org/en-US/docs/Web/HTTP/CORS
    |
    */

    'paths' => ['api/*', 'sanctum/csrf-cookie'],

    'allowed_methods' => ['*'],

    // Explicit allow-list rather than '*' — the React frontend authenticates
    // with a Bearer token (not cookies), but a wildcard origin still lets
    // any site's JS read API responses from a visitor's browser, which is
    // unnecessary exposure for an authenticated API. Comma-separate extra
    // origins (e.g. a staging domain) in CORS_ALLOWED_ORIGINS.
    'allowed_origins' => array_filter(array_merge(
        [env('FRONTEND_URL', 'http://localhost:5183')],
        explode(',', (string) env('CORS_ALLOWED_ORIGINS', '')),
        // The packaged branch POS desktop app serves itself from this fixed
        // custom origin (desktop-app/electron/main.js) rather than file://,
        // whose "null" origin can't be safely allow-listed. Always allowed,
        // so every branch till works without per-install server config.
        ['app://pos'],
    )),

    'allowed_origins_patterns' => [],

    // X-Branch: the Super Admin's branch switcher (see ResolveBranchContext).
    'allowed_headers' => ['Accept', 'Authorization', 'Content-Type', 'X-Requested-With', 'X-Branch'],

    'exposed_headers' => [],

    'max_age' => 0,

    'supports_credentials' => false,

];
