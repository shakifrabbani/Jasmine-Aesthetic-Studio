<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Pos\PosCashMovementRequest;
use App\Http\Requests\Pos\PosCloseCounterRequest;
use App\Http\Requests\Pos\PosOpenCounterRequest;
use App\Http\Resources\CashMovementResource;
use App\Http\Resources\CashSessionResource;
use App\Http\Resources\PaymentResource;
use App\Models\CashSession;
use App\Models\Payment;
use App\Services\Interfaces\CashRegisterServiceInterface;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/**
 * The cash register. The till (/pos/...) opens its counter, records cash in
 * and out, and closes; the admin panel (/cash-sessions, /reports) reads
 * every counter's sessions, reopens one with a reason, and reports
 * collections. All of it inside the request's branch.
 */
class CashRegisterController extends Controller
{
    public function __construct(private readonly CashRegisterServiceInterface $register) {}

    // ---- The till ----------------------------------------------------------

    /** This device's counter and its open session (with live figures), if any. */
    public function counter(Request $request): JsonResponse
    {
        $request->validate(['device_id' => ['required', 'string', 'max:64'], 'name' => ['nullable', 'string', 'max:60']]);
        $counter = $this->register->counterForDevice($request->query('device_id'), $request->query('name'));
        $session = $this->register->currentSession($counter);

        return $this->success([
            'counter' => ['uuid' => $counter->uuid, 'name' => $counter->name],
            'session' => $session ? (new CashSessionResource($session->load(['counter', 'openedBy:id,name'])))->withFigures($this->register->summary($session)) : null,
        ], 'Counter retrieved successfully.');
    }

    public function open(PosOpenCounterRequest $request): JsonResponse
    {
        $session = $this->register->open($request->validated(), $request->user());

        return $this->created(
            (new CashSessionResource($session->load(['counter', 'openedBy:id,name'])))->withFigures($this->register->summary($session)),
            'Counter opened.',
        );
    }

    public function summary(Request $request, string $session): JsonResponse
    {
        $found = $this->register->find($session);

        return $this->success((new CashSessionResource($found))->withFigures($this->register->summary($found)), 'Counter session retrieved successfully.');
    }

    public function movement(PosCashMovementRequest $request, string $session): JsonResponse
    {
        $found = $this->ownSession($request, $session);
        $movement = $this->register->recordMovement($found, $request->validated(), $request->user());

        return $this->created(new CashMovementResource($movement), 'Cash movement recorded.');
    }

    public function close(PosCloseCounterRequest $request, string $session): JsonResponse
    {
        $found = $this->ownSession($request, $session);
        $closed = $this->register->close($found, $request->validated(), $request->user());

        return $this->success(
            (new CashSessionResource($closed))->withFigures($this->register->summary($closed)),
            $closed->status->value === 'closed' ? 'Counter closed.' : 'Counter closed — waiting for offline sales to sync before it is final.',
        );
    }

    // ---- The admin panel ---------------------------------------------------

    public function index(): JsonResponse
    {
        $perPage = (int) request()->integer('per_page', 20);

        return $this->success(CashSessionResource::collection($this->register->list($perPage)), 'Counter sessions retrieved successfully.');
    }

    public function show(string $session): JsonResponse
    {
        $found = $this->register->find($session)->load('branch');

        return $this->success([
            'session' => (new CashSessionResource($found))->withFigures($this->register->summary($found)),
            'movements' => CashMovementResource::collection($found->movements()->with('createdBy:id,name')->orderBy('occurred_at')->get()),
            'payments' => PaymentResource::collection(Payment::query()->where('cash_session_id', $found->getKey())->with(['invoice:id,uuid,invoice_number,issue_date,cash_session_id'])->orderBy('received_at')->get()),
            'refunds' => PaymentResource::collection(Payment::query()->where('refund_cash_session_id', $found->getKey())->with(['invoice:id,uuid,invoice_number'])->orderBy('refunded_at')->get()),
            'events' => $found->events()->with('user:id,name')->orderBy('created_at')->orderBy('id')->get()->map(fn ($event) => [
                'type' => $event->type, 'user' => $event->user?->name, 'data' => $event->data, 'at' => $event->created_at,
            ]),
        ], 'Counter session retrieved successfully.');
    }

    public function reopen(Request $request, string $session): JsonResponse
    {
        $data = $request->validate(['reason' => ['required', 'string', 'max:500']]);
        $reopened = $this->register->reopen($this->register->find($session), $data['reason'], $request->user());

        return $this->success(new CashSessionResource($reopened), 'Counter session reopened.');
    }

    public function collections(Request $request): JsonResponse
    {
        $data = $request->validate([
            'from' => ['required', 'date'],
            'to' => ['required', 'date', 'after_or_equal:from'],
        ]);

        return $this->success($this->register->collections($data['from'], $data['to']), 'Collections retrieved successfully.');
    }

    /**
     * A till may only act on its own counter's session; an admin on any
     * session of their branch (BranchScope already hides other branches').
     */
    private function ownSession(Request $request, string $uuid): CashSession
    {
        $session = $this->register->find($uuid);

        if ($request->user()->isPosUser() && $session->counter?->device_id !== $request->input('device_id')) {
            throw ValidationException::withMessages(['cash_session' => ['This session belongs to another counter.']]);
        }

        return $session;
    }
}
