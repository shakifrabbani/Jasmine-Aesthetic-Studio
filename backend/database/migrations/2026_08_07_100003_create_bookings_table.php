<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('bookings', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->string('reference', 20)->unique();

            $table->foreignId('customer_id')->constrained()->cascadeOnDelete();
            // Nullable: a booking can be taken before a stylist is assigned.
            $table->foreignId('staff_id')->nullable()->constrained('staff')->nullOnDelete();
            $table->foreignId('service_id')->constrained()->restrictOnDelete();

            $table->dateTime('scheduled_at');
            $table->enum('status', ['pending', 'completed', 'cancelled'])->default('pending');

            // Price snapshot taken from services.price when the booking is
            // created. Revenue sums this column (completed bookings only), so
            // reports stay correct after a service's catalogue price changes.
            $table->decimal('price', 10, 2);
            $table->text('notes')->nullable();
            $table->timestamps();
            $table->softDeletes();

            // Backs the dashboard's per-status counts and the revenue/calendar
            // queries, which all filter or group by these two columns.
            $table->index(['status', 'scheduled_at']);
            $table->index('scheduled_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('bookings');
    }
};
