<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Clinic;

use App\Http\Controllers\Controller;
use App\Models\Clinic\Appointment;
use App\Models\Clinic\Certificate;
use App\Models\Clinic\ClinicModel;
use App\Models\Clinic\Consultation;
use App\Models\Clinic\Expense;
use App\Models\Clinic\FollowUp;
use App\Models\Clinic\GalleryItem;
use App\Models\Clinic\Invoice;
use App\Models\Clinic\Package;
use App\Models\Clinic\Patient;
use App\Models\Clinic\PatientPackage;
use App\Models\Clinic\Payment;
use App\Models\Clinic\Photo;
use App\Models\Clinic\Product;
use App\Models\Clinic\SkinAssessment;
use App\Models\Clinic\Staff;
use App\Models\Clinic\Treatment;
use App\Models\Clinic\TreatmentSession;
use App\Services\FileUploadService;
use App\Support\ClinicAccess;
use App\Support\ClinicLog;
use App\Support\Like;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use App\Support\DatabaseConflicts;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\Response;

/**
 * List, show, create, update and delete for every clinic record. What each
 * one accepts and returns is declared on its model (see ClinicModel); who may
 * do it, in ClinicAccess.
 */
class ResourceController extends Controller
{
    public const array RESOURCES = [
        'patients' => Patient::class,
        'appointments' => Appointment::class,
        'consultations' => Consultation::class,
        'assessments' => SkinAssessment::class,
        'sessions' => TreatmentSession::class,
        'photos' => Photo::class,
        'follow-ups' => FollowUp::class,
        'treatments' => Treatment::class,
        'categories' => \App\Models\Clinic\Category::class,
        'packages' => Package::class,
        'patient-packages' => PatientPackage::class,
        'products' => Product::class,
        'suppliers' => \App\Models\Clinic\Supplier::class,
        'staff' => Staff::class,
        'certificates' => Certificate::class,
        'gallery' => GalleryItem::class,
        'youtube-shorts' => \App\Models\Clinic\YouTubeShort::class,
        'expenses' => Expense::class,
        'invoices' => Invoice::class,
        'payments' => Payment::class,
    ];

    /** Written by their own endpoints (billing), so never through this controller. */
    private const array READ_ONLY = ['invoices', 'payments'];

    /** Created by selling a package; only edited here. */
    private const array NO_CREATE = ['patient-packages'];

    public function __construct(private readonly FileUploadService $uploads) {}

    public function index(Request $request, string $resource): JsonResponse
    {
        $class = $this->authorized($request, $resource, 'view');
        $query = $class::query()->with([...$class::LOADS, ...$class::WITH]);

        if ($term = Like::term($request->query('search'))) {
            $query->matching($term);
        }
        foreach ((array) $request->query('filter', []) as $column => $value) {
            if (is_string($value) && $value !== '' && in_array($column, $class::FILTERS, true)) {
                $query->where($column, $value);
            }
        }
        if (is_string($uuid = $request->query('patient')) && $uuid !== '' && isset($class::REFS['patient_uuid']) || $class::SEARCH_PATIENT && is_string($uuid) && $uuid !== '') {
            $query->whereHas('patient', fn ($q) => $q->where('uuid', $uuid));
        }
        if ($class === Product::class && $request->boolean('low')) {
            $query->whereColumn('stock_quantity', '<=', 'low_stock_threshold');
        }
        if ($class::DATE !== null) {
            foreach (['from' => '>=', 'to' => '<='] as $param => $operator) {
                $date = $request->query($param);
                if (is_string($date) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $date)) {
                    $query->whereDate($class::DATE, $operator, $date);
                }
            }
        }

        [$column, $direction] = $class::SORT;
        $perPage = min(100, max(1, $request->integer('per_page', 15)));
        $page = $query->orderBy($column, $direction)->orderBy('id', $direction)->paginate($perPage);

        return $this->success($page->through(fn (ClinicModel $m) => $m->toApi($request->user())));
    }

    public function show(Request $request, string $resource, string $uuid): JsonResponse
    {
        $record = $this->find($request, $resource, $uuid, 'view');
        if ($record instanceof Invoice) {
            $record->load(['items', 'payments']);
        }

        return $this->success($record->toApi($request->user()));
    }

    public function store(Request $request, string $resource): JsonResponse
    {
        $class = $this->authorized($request, $resource, 'manage');
        abort_if(in_array($resource, self::NO_CREATE, true), Response::HTTP_METHOD_NOT_ALLOWED);

        $record = $this->save($request, $class, null);

        return $this->created($record->toApi($request->user()), $class::LABEL.' saved.');
    }

    public function update(Request $request, string $resource, string $uuid): JsonResponse
    {
        $record = $this->find($request, $resource, $uuid, 'manage');

        return $this->success($this->save($request, $record::class, $record)->toApi($request->user()), $record::LABEL.' updated.');
    }

    /** Sets a hand-ordered list's order: the uuids, first to last. */
    public function reorder(Request $request, string $resource): JsonResponse
    {
        $class = $this->authorized($request, $resource, 'manage');
        abort_unless($class::REORDERABLE, Response::HTTP_NOT_FOUND);
        $data = $request->validate([
            'uuids' => ['required', 'array', 'min:1', 'max:500'],
            'uuids.*' => ['required', 'uuid', 'distinct'],
        ]);

        DB::transaction(function () use ($class, $data, $request): void {
            $ids = $class::query()->whereIn('uuid', $data['uuids'])->lockForUpdate()->pluck('id', 'uuid');
            if ($ids->count() !== count($data['uuids'])) {
                throw ValidationException::withMessages(['uuids' => ['Some of these were deleted meanwhile. Reload the page and try again.']]);
            }
            foreach ($data['uuids'] as $position => $uuid) {
                $class::query()->whereKey($ids[$uuid])->update(['display_order' => $position + 1]);
            }
            ClinicLog::audit($request->user(), 'updated', $class::MODULE, $class::LABEL.' order changed');
        });

        [$column, $direction] = $class::SORT;

        return $this->success($class::query()->with($class::LOADS)->orderBy($column, $direction)->orderBy('id')->get()
            ->map(fn (ClinicModel $m) => $m->toApi($request->user())), 'Order saved.');
    }

    public function destroy(Request $request, string $resource, string $uuid): JsonResponse
    {
        $record = $this->find($request, $resource, $uuid, 'manage');
        // Removing records is for the people who answer for them.
        abort_unless(ClinicAccess::isAdmin($request->user()), Response::HTTP_FORBIDDEN, 'Only a clinic admin can delete records.');

        DB::transaction(function () use ($record, $request): void {
            $record->beforeDelete();
            $record->delete();
            ClinicLog::audit($request->user(), 'deleted', $record::MODULE, $record::LABEL.' deleted: '.$this->describe($record), $record);
        });

        return $this->deleted($record::LABEL.' deleted.');
    }

    /** A patient photo: streamed to clinical staff only, never cached by a shared cache. */
    public function photo(Request $request, string $uuid): Response
    {
        /** @var Photo $photo */
        $photo = $this->find($request, 'photos', $uuid, 'view');
        abort_unless(Storage::disk('local')->exists($photo->image_path), Response::HTTP_NOT_FOUND);

        return Storage::disk('local')->response($photo->image_path, null, [
            'Cache-Control' => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    /**
     * Stock in or out by hand, always into or out of a batch, with a movement for each:
     * - restock / opening: in, into a new batch (batch number, expiry) or an existing one;
     * - adjustment: in or out (a count correction), with a reason;
     * - damaged: out, with a reason; expired: out of expired batches only (a write-off), with a reason.
     * The quantity may be in one of the item's packs (unit_uuid): 2 boxes of 100 = 200 base units.
     */
    public function adjustStock(Request $request, string $uuid): JsonResponse
    {
        $product = $this->find($request, 'products', $uuid, 'manage');
        $data = $request->validate([
            'type' => ['required', 'in:restock,opening,adjustment,damaged,expired'],
            'change' => ['required', 'integer', 'not_in:0', 'min:-99999', 'max:99999'],
            'note' => ['required_if:type,adjustment,damaged,expired', 'nullable', 'string', 'max:255'],
            // A purchase price for one (of the pack, when unit_uuid is given); it becomes the item's cost price.
            'unit_cost' => ['nullable', 'numeric', 'min:0', 'max:9999999'],
            'unit_uuid' => ['nullable', 'uuid'],
            'batch_uuid' => ['nullable', 'uuid'],
            'batch_number' => ['nullable', 'string', 'max:60'],
            'expires_on' => ['nullable', 'date'],
            'manufactured_on' => ['nullable', 'date', 'before_or_equal:today'],
        ]);
        if (in_array($data['type'], ['restock', 'opening'], true) && $data['change'] < 0) {
            throw ValidationException::withMessages(['change' => ['A restock adds stock. Use "adjustment" to take some off.']]);
        }
        if (in_array($data['type'], ['damaged', 'expired'], true) && $data['change'] > 0) {
            throw ValidationException::withMessages(['change' => ['Damaged or expired stock is taken off: enter a minus quantity.']]);
        }

        $updated = DatabaseConflicts::retry(fn (): Product => DB::transaction(function () use ($product, $data, $request): Product {
            $locked = Product::query()->lockForUpdate()->findOrFail($product->id);
            $unit = null;
            if (! empty($data['unit_uuid'])) {
                $unit = $locked->units()->where('uuid', $data['unit_uuid'])->first()
                    ?? throw ValidationException::withMessages(['unit_uuid' => ['That pack is not one of this item\'s.']]);
            }
            $per = $unit?->base_quantity ?? 1;
            $batch = null;
            if (! empty($data['batch_uuid'])) {
                $batch = $locked->batches()->where('uuid', $data['batch_uuid'])->first()
                    ?? throw ValidationException::withMessages(['batch_uuid' => ['That batch is not one of this item\'s.']]);
            }
            $unitCost = in_array($data['type'], ['restock', 'opening'], true) && isset($data['unit_cost']) ? round((float) $data['unit_cost'] / $per, 4) : null;
            if ($unitCost !== null) {
                $locked->forceFill(['cost_price' => round($unitCost, 2)])->saveQuietly();
            }
            $locked->move($data['change'] * $per, $data['type'], $request->user(), $data['note'] ?? null, null, $unitCost, $batch, [
                'batch_number' => trim((string) ($data['batch_number'] ?? '')) ?: null, 'expires_on' => $data['expires_on'] ?? null,
                'manufactured_on' => $data['manufactured_on'] ?? null,
            ], $unit?->name ?? $locked->base_unit, abs($data['change']));
            ClinicLog::audit($request->user(), 'stock', 'products', "Stock of {$locked->name}: {$data['type']} ".($data['change'] > 0 ? '+' : '').$data['change'].' '.($unit?->name ?? $locked->base_unit).($data['note'] ?? '' ? " ({$data['note']})" : ''), $locked);

            return $locked;
        }));

        return $this->success($updated->load([...Product::WITH])->toApi($request->user()), 'Stock updated.');
    }

    public function stockHistory(Request $request, string $uuid): JsonResponse
    {
        $product = $this->find($request, 'products', $uuid, 'view');
        // A purchase price is shown only to those who see cost prices.
        $columns = ['m.type', 'm.change', 'm.balance', 'm.note', 'm.unit_name', 'm.unit_quantity', 'm.reference_type', 'm.created_at', 'u.name as user', 'b.batch_number', 'b.expires_on as batch_expires_on', 'v.number as invoice'];
        if (ClinicAccess::can($request->user(), 'products', 'manage')) {
            $columns[] = 'm.unit_cost';
        }

        return $this->success(DB::table('clinic_stock_movements as m')
            ->leftJoin('users as u', 'u.id', '=', 'm.user_id')
            ->leftJoin('clinic_batches as b', 'b.id', '=', 'm.batch_id')
            ->leftJoin('clinic_invoices as v', 'v.id', '=', 'm.invoice_id')
            ->where('m.product_id', $product->id)
            ->orderByDesc('m.id')->limit(200)
            ->get($columns));
    }

    /** Short lists for the forms' pickers; patients are searched, never all sent. */
    public function lookup(Request $request, string $resource): JsonResponse
    {
        abort_unless(in_array($resource, ['patients', 'staff', 'treatments', 'categories', 'packages', 'products', 'patient-packages', 'suppliers'], true), Response::HTTP_NOT_FOUND);
        $class = $this->authorized($request, $resource, 'view');
        $query = $class::query()->with($class::WITH);
        if ($term = Like::term($request->query('search'))) {
            $query->matching($term);
        }
        if ($resource === 'patient-packages') {
            $query->whereHas('patient', fn ($q) => $q->where('uuid', (string) $request->query('patient')))->where('status', 'active');
        } elseif ($resource !== 'patients') {
            $query->where('status', 'active');
        }
        [$column, $direction] = $class::SORT;

        return $this->success($query->orderBy($column, $direction)->limit($resource === 'patients' ? 20 : 300)->get()
            ->map(fn (ClinicModel $m) => ['uuid' => $m->uuid, 'name' => $m->label()] + $m->summary() + ($m instanceof Product || $m instanceof Package || $m instanceof PatientPackage ? $m->toApi($request->user()) : []))
            ->all());
    }

    /** @param class-string<ClinicModel> $class */
    private function save(Request $request, string $class, ?ClinicModel $existing): ClinicModel
    {
        $user = $request->user();
        $rules = $class::rules($existing);
        foreach ($class::REFS as $field => [, , $required]) {
            $rules[$field] = [$required ? 'required' : 'nullable', 'uuid'];
        }
        foreach ($class::UPLOADS as $field => [, $disk]) {
            $required = ($disk === 'local' || in_array($field, $class::REQUIRED_UPLOADS, true)) && ! $existing;
            $rules[$field] = [$required ? 'required' : 'nullable', ...$class::uploadRules($field)];
        }
        if (! ClinicAccess::seesClinical($user)) {
            $rules = array_diff_key($rules, array_flip($class::CLINICAL_FIELDS));
        }

        $data = Validator::make($class::input($request->all()), $rules)->validate();

        foreach ($class::REFS as $field => [$column, $related]) {
            if (! array_key_exists($field, $data)) {
                continue;
            }
            $data[$column] = $data[$field] === null ? null : ($related::query()->where('uuid', $data[$field])->value('id')
                ?? throw ValidationException::withMessages([$field => ['The selected record no longer exists.']]));
            unset($data[$field]);
        }

        // A foreign key the form left out keeps its saved value for prepare()'s checks.
        foreach ($class::REFS as [$column]) {
            if ($existing && ! array_key_exists($column, $data)) {
                $data[$column] = $existing->{$column};
            }
        }

        // Fields that aren't columns (a product's packs and opening stock, a consultation's medicines) are the record's own to save.
        $extra = array_intersect_key($data, array_flip($class::EXTRA));
        $data = array_diff_key($data, $extra);

        $stored = [];
        $replaced = [];
        foreach ($class::UPLOADS as $field => [$column, $disk, $directory]) {
            unset($data[$field]);
            if ($file = $request->file($field)) {
                $data[$column] = $class::storeUpload($this->uploads, $field, $file, $directory, $disk);
                $stored[] = [$data[$column], $disk];
                if ($existing?->{$column}) {
                    $replaced[] = [$existing->{$column}, $disk];
                }
            }
        }

        try {
            // One transaction: when two saves meet in the database it runs again (QA 2026-12-04), each time
            // on the record as the database has it, never on a copy changed by a try that was rolled back.
            $record = DatabaseConflicts::retry(fn (): ClinicModel => DB::transaction(function () use ($class, $existing, $data, $extra, $user): ClinicModel {
                $existing = $existing?->fresh();
                $record = $existing ?? new $class;
                $record->fill($class::prepare($data, $existing));
                $changed = array_keys($record->getDirty());
                $record->save();
                $record->afterSave($existing === null, $user);
                $record->saveExtra($extra, $user);
                ClinicLog::audit($user, $existing ? 'updated' : 'created', $class::MODULE,
                    $class::LABEL.($existing ? ' updated: ' : ' added: ').$this->describe($record->load($class::LOADS)), $record,
                    $existing ? array_values(array_diff($changed, ['phone_key'])) : []);

                return $record;
            }));
        } catch (\Throwable $e) {
            foreach ($stored as [$path, $disk]) {
                $this->uploads->delete($path, $disk);
            }
            throw $e;
        }

        foreach ($replaced as [$path, $disk]) {
            $this->uploads->delete($path, $disk);
        }

        return $record->refresh()->load([...$class::LOADS, ...$class::WITH]);
    }

    private function describe(ClinicModel $record): string
    {
        $patient = in_array('patient', $record::LOADS, true) ? $record->patient : null;

        return $patient ? $patient->name.' ('.$patient->mrn.')' : $record->label();
    }

    private function find(Request $request, string $resource, string $uuid, string $ability): ClinicModel
    {
        $class = $this->authorized($request, $resource, $ability);

        return $class::query()->with([...$class::LOADS, ...$class::WITH])->where('uuid', $uuid)->firstOrFail();
    }

    /** @return class-string<ClinicModel> */
    private function authorized(Request $request, string $resource, string $ability): string
    {
        $class = self::RESOURCES[$resource] ?? abort(Response::HTTP_NOT_FOUND);
        abort_unless(ClinicAccess::can($request->user(), $class::MODULE, $ability), Response::HTTP_FORBIDDEN, 'Your clinic role does not allow this.');
        abort_if($ability === 'manage' && in_array($resource, self::READ_ONLY, true), Response::HTTP_METHOD_NOT_ALLOWED, 'Invoices and payments are changed from billing.');

        return $class;
    }
}
