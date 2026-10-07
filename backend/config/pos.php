<?php

/*
|--------------------------------------------------------------------------
| Branch POS desktop app
|--------------------------------------------------------------------------
|
| Where admins download the current installer (admin panel -> POS Logins).
| Publishing a new build = upload the .exe and update these two values;
| nothing else changes.
|
*/

return [
    'app' => [
        'version' => env('POS_APP_VERSION'),
        'download_url' => env('POS_APP_DOWNLOAD_URL'),
    ],
];
