<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Clinic;

use App\Http\Controllers\Controller;
use App\Models\Clinic\Appointment;
use App\Models\Clinic\Certificate;
use App\Models\Clinic\GalleryItem;
use App\Models\Clinic\Package;
use App\Models\Clinic\Patient;
use App\Models\Clinic\Setting;
use App\Models\Clinic\Staff;
use App\Models\Clinic\Category;
use App\Models\Clinic\Treatment;
use App\Support\ClinicLog;
use App\Support\Phone;
use App\Support\SalonTime;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use App\Support\DatabaseConflicts;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/** The clinic website: its public details and appointment requests. */
class PublicClinicController extends Controller
{
    public function show(): JsonResponse
    {
        $settings = Setting::current();
        $price = fn (string $amount): ?string => $settings->show_prices ? $amount : null;
        $image = fn (Treatment|Staff|Certificate $m): ?string => $m->toApi(null)['image_url'];

        return $this->success([
            'clinic' => $settings->only(['name', 'tagline', 'about', 'phone', 'whatsapp', 'email', 'address', 'city', 'business_hours', 'social_links', 'online_booking']),
            'categories' => Category::query()->where('status', 'active')->orderBy('display_order')->orderBy('name')->get(['uuid', 'name', 'description']),
            'treatments' => Treatment::query()->with('menuCategory:id,uuid')->where('status', 'active')->where('show_on_website', true)->orderBy('display_order')->orderBy('name')->get()
                ->map(fn (Treatment $t) => [
                    ...$t->only(['uuid', 'name', 'category', 'description', 'duration_minutes', 'is_featured']),
                    'category_uuid' => $t->menuCategory?->uuid,
                    'price' => $price($t->price),
                    // Prices only when the clinic shows them (Settings); the kind of price and its note always.
                    'price_type' => $t->price_type ?? 'fixed',
                    'max_price' => $t->max_price !== null ? $price($t->max_price) : null,
                    'price_options' => collect($t->price_options ?? [])->map(fn (array $o) => ['name' => $o['name'], 'price' => $price((string) $o['price'])])->all(),
                    'price_note' => $t->price_note,
                    'image_url' => $image($t),
                ]),
            'team' => Staff::query()->where('status', 'active')->where('show_on_website', true)->orderBy('display_order')->orderBy('name')->get()
                ->map(fn (Staff $s) => [...$s->only(['uuid', 'name', 'kind', 'title', 'bio']), 'image_url' => $image($s)]),
            // Registrations and certificates, in the order the clinic set.
            'certificates' => Certificate::query()->with('staff:id,name')->where('show_on_website', true)->orderBy('display_order')->orderBy('id')->get()
                ->map(fn (Certificate $c) => [...$c->only(['uuid', 'title', 'issuer', 'issued_year']), 'doctor' => $c->staff?->name, 'image_url' => $image($c)]),
            // The website gallery's photos and videos, in the order the clinic set.
            'gallery' => GalleryItem::query()->where('show_on_website', true)->orderBy('display_order')->orderBy('id')->get()
                ->map(fn (GalleryItem $g) => collect($g->toApi(null))->only(['uuid', 'kind', 'title', 'media_url', 'poster_url'])),
            'youtube_shorts' => \App\Models\Clinic\YouTubeShort::query()->where('show_on_website', true)->orderBy('display_order')->orderBy('id')->get()
                ->map(fn (\App\Models\Clinic\YouTubeShort $short) => collect($short->toApi(null))->only(['uuid', 'title', 'video_id', 'youtube_url', 'thumbnail_url'])),
            'packages' => Package::query()->with('treatment')->where('status', 'active')->where('show_on_website', true)->orderBy('name')->get()
                ->map(fn (Package $p) => [...$p->only(['uuid', 'name', 'description', 'sessions_count', 'validity_days']), 'price' => $price($p->price), 'treatment' => $p->treatment?->name]),
        ]);
    }

    /** A request, not a confirmed booking: the clinic confirms it from the admin panel. */
    public function book(Request $request): JsonResponse
    {
        $settings = Setting::current();
        abort_unless($settings->online_booking, 403, 'Online booking is switched off. Please call the clinic.');

        $data = $request->validate([
            'name' => ['required', 'string', 'min:2', 'max:120'],
            'phone' => ['required', 'string', 'max:40', function (string $attribute, mixed $value, \Closure $fail): void {
                if ($problem = Phone::problem((string) $value)) {
                    $fail($problem);
                }
            }],
            'email' => ['nullable', 'email', 'max:255'],
            'treatment_uuid' => ['nullable', 'uuid'],
            'staff_uuid' => ['nullable', 'uuid'],
            'scheduled_at' => ['required', 'date'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'consent' => ['accepted'],
            // A field people never see; bots fill it in.
            'website' => ['nullable', 'max:0'],
        ]);

        $at = SalonTime::parse($data['scheduled_at']);
        if ($at->lt(now()->addMinutes(30)) || $at->gt(now()->addDays(60))) {
            throw ValidationException::withMessages(['scheduled_at' => ['Choose a time from half an hour ahead up to 60 days ahead.']]);
        }
        if ($message = $this->closedMessage($settings, $at)) {
            throw ValidationException::withMessages(['scheduled_at' => [$message]]);
        }

        $treatment = empty($data['treatment_uuid']) ? null : (Treatment::query()->where('uuid', $data['treatment_uuid'])->where('status', 'active')->where('show_on_website', true)->first()
            ?? throw ValidationException::withMessages(['treatment_uuid' => ['This treatment is no longer offered.']]));
        $staff = empty($data['staff_uuid']) ? null : (Staff::query()->where('uuid', $data['staff_uuid'])->where('status', 'active')->where('show_on_website', true)->first()
            ?? throw ValidationException::withMessages(['staff_uuid' => ['This doctor is no longer available.']]));

        // One transaction: run again, rather than fail, when two bookings meet in the database (QA 2026-12-04).
        $appointment = DatabaseConflicts::retry(fn (): Appointment => DB::transaction(function () use ($data, $at, $treatment, $staff): Appointment {
            // A returning patient keeps their own file; a visitor can never change it from here.
            $patient = Patient::query()->where('phone_key', Phone::normalize($data['phone']))
                ->whereRaw('lower(name) = ?', [mb_strtolower(trim($data['name']))])->first();
            if (! $patient) {
                $patient = Patient::query()->create(Patient::prepare(['name' => trim($data['name']), 'phone' => $data['phone'], 'email' => $data['email'] ?? null], null));
                $patient->afterSave(true, null);
            }

            $appointment = Appointment::query()->create(Appointment::prepare([
                'patient_id' => $patient->id, 'staff_id' => $staff?->id, 'treatment_id' => $treatment?->id,
                'type' => $treatment ? 'treatment' : 'consultation', 'scheduled_at' => $at->toIso8601String(),
                'status' => 'pending', 'source' => 'website', 'notes' => $data['notes'] ?? null,
            ], null));
            ClinicLog::audit(null, 'created', 'appointments', 'New appointment booked on the website', $appointment);
            ClinicLog::notify('appointments', 'New website appointment', $patient->name.' — '.$at->format('j M, g:i A'));

            return $appointment;
        }));

        return $this->created(['scheduled_at' => $appointment->scheduled_at], 'Thank you. We will call you to confirm your appointment.');
    }

    private function closedMessage(Setting $settings, \Illuminate\Support\Carbon $at): ?string
    {
        $hours = $settings->business_hours[strtolower($at->format('l'))] ?? null;
        if ($hours === null) {
            return null;
        }
        if (! empty($hours['closed'])) {
            return 'The clinic is closed on '.$at->format('l').'s.';
        }
        $time = $at->format('H:i');

        return $time < ($hours['open'] ?? '00:00') || $time >= ($hours['close'] ?? '24:00') ? "The clinic is open {$hours['open']} to {$hours['close']} on ".$at->format('l').'s.' : null;
    }
}
