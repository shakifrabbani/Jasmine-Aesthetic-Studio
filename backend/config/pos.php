<?php

/*
|--------------------------------------------------------------------------
| Branch POS desktop app
|--------------------------------------------------------------------------
|
| Where admins download the current installer (admin panel -> POS Logins).
| The link may be a path on this site (/downloads/Jasmine-POS-Setup-2.0.0.exe),
| so it keeps working when the domain changes.
| Publishing a new build = upload the .exe and update these two values;
| nothing else changes.
|
*/

return [
    'app' => [
        'version' => env('POS_APP_VERSION'),
        'download_url' => env('POS_APP_DOWNLOAD_URL'),
    ],

    /*
    | Billing tabs: how many open bills a POS login may hold at once. An admin
    | sets it per login (users.pos_tab_limit); `default` applies when they
    | haven't, `max` is the technical ceiling an admin can choose.
    */
    'tabs' => [
        'default' => (int) env('POS_DEFAULT_TABS', 3),
        'max' => (int) env('POS_MAX_TABS', 50),
    ],

    /*
    | Cash register. `required`: a till sale must belong to an open counter
    | session (Day Open). Turn it off only while tills older than 1.6 are
    | still in use — their sales then land outside any drawer.
    */
    'cash_sessions' => [
        'required' => (bool) env('POS_REQUIRE_CASH_SESSION', true),
    ],

    /*
    | Offline tills. `auth_hours`: how long after its last online check a
    | till may be used offline. `max_age_hours`: the oldest an offline sale,
    | payment or movement may be when it syncs (older needs an admin).
    */
    'offline' => [
        'auth_hours' => (int) env('POS_OFFLINE_AUTH_HOURS', 72),
        'max_age_hours' => (int) env('POS_OFFLINE_MAX_AGE_HOURS', 168),
    ],

    /*
    | How many times a sale (or a bill raised in the admin panel) is tried
    | when it collides with another one in the database — see
    | App\Support\DatabaseConflicts.
    */
    'conflict_attempts' => (int) env('POS_CONFLICT_ATTEMPTS', 10),

    /*
    | Client phone numbers (App\Support\Phone). A number is the client's
    | identity at the till, so "0300-1234567", "0300 1234567" and
    | "+92 300 1234567" must all be the same client. country_code is the
    | dialling code an international form is folded back from (to the local
    | form starting with trunk_prefix); the digit limits are what a till
    | accepts as a real number.
    */
    'phone' => [
        'country_code' => env('POS_PHONE_COUNTRY_CODE', '92'),
        'trunk_prefix' => env('POS_PHONE_TRUNK_PREFIX', '0'),
        'min_digits' => (int) env('POS_PHONE_MIN_DIGITS', 10),
        'max_digits' => (int) env('POS_PHONE_MAX_DIGITS', 15),
    ],
];
