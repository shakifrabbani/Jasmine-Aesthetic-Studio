<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Jasmine Skin Clinic. Every table is `clinic_*`: the clinic
 * shares the login and the admin panel with the Aesthetic Studio, never its
 * customers, sales or stock.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            // Only for role = clinic_staff: admin, doctor, receptionist, pharmacist.
            $table->string('clinic_role', 20)->nullable()->after('role');
        });

        Schema::create('clinic_settings', function (Blueprint $table): void {
            $table->id();
            $table->string('name')->default('Jasmine Skin Clinic');
            $table->string('tagline')->nullable();
            $table->text('about')->nullable();
            $table->string('phone', 40)->nullable();
            $table->string('whatsapp', 40)->nullable();
            $table->string('email')->nullable();
            $table->string('address')->nullable();
            $table->string('city', 80)->nullable();
            $table->json('business_hours')->nullable();
            $table->string('invoice_footer')->nullable();
            $table->boolean('online_booking')->default(true);
            $table->boolean('show_prices')->default(false);
            $table->timestamps();
        });

        Schema::create('clinic_staff', function (Blueprint $table): void {
            $this->base($table);
            $table->string('name');
            $table->string('kind', 20)->default('doctor');
            $table->string('title')->nullable();
            $table->string('phone', 40)->nullable();
            $table->string('email')->nullable();
            $table->text('bio')->nullable();
            $table->string('image_path')->nullable();
            $table->boolean('show_on_website')->default(false);
            $table->string('status', 20)->default('active')->index();
            $table->unsignedInteger('display_order')->default(0);
        });

        Schema::create('clinic_treatments', function (Blueprint $table): void {
            $this->base($table);
            $table->string('name');
            $table->string('category', 80)->nullable();
            $table->text('description')->nullable();
            $table->decimal('price', 12, 2)->default(0);
            $table->unsignedSmallInteger('duration_minutes')->default(30);
            $table->string('image_path')->nullable();
            $table->boolean('show_on_website')->default(true);
            $table->string('status', 20)->default('active')->index();
            $table->unsignedInteger('display_order')->default(0);
        });

        Schema::create('clinic_patients', function (Blueprint $table): void {
            $this->base($table);
            $table->string('mrn', 20)->nullable()->unique();
            $table->string('name')->index();
            $table->string('phone', 40)->nullable();
            // Digits only, local form: how a returning patient is recognised.
            $table->string('phone_key', 20)->nullable()->index();
            $table->string('email')->nullable();
            $table->string('gender', 10)->nullable();
            $table->date('date_of_birth')->nullable();
            $table->string('city', 80)->nullable();
            $table->string('address')->nullable();
            $table->string('allergies', 1000)->nullable();
            $table->text('medical_history')->nullable();
            $table->string('skin_type', 20)->nullable();
            $table->text('notes')->nullable();
            $table->string('status', 20)->default('active');
        });

        Schema::create('clinic_appointments', function (Blueprint $table): void {
            $this->base($table);
            $this->patient($table);
            $this->staff($table);
            $table->foreignId('treatment_id')->nullable()->constrained('clinic_treatments')->nullOnDelete();
            $table->string('type', 20)->default('consultation');
            $table->dateTime('scheduled_at')->index();
            $table->unsignedSmallInteger('duration_minutes')->default(30);
            $table->string('status', 20)->default('pending')->index();
            $table->string('source', 20)->default('admin');
            $table->text('notes')->nullable();
        });

        Schema::create('clinic_consultations', function (Blueprint $table): void {
            $this->base($table);
            $this->patient($table);
            $this->staff($table);
            $table->dateTime('consulted_at')->index();
            $table->text('complaint')->nullable();
            $table->text('findings')->nullable();
            $table->text('diagnosis')->nullable();
            $table->text('plan')->nullable();
            $table->text('prescription')->nullable();
            $table->string('status', 20)->default('open');
        });

        Schema::create('clinic_skin_assessments', function (Blueprint $table): void {
            $this->base($table);
            $this->patient($table);
            $this->staff($table);
            $table->dateTime('assessed_at')->index();
            $table->string('skin_type', 20)->nullable();
            $table->string('fitzpatrick', 5)->nullable();
            foreach (['hydration', 'oiliness', 'acne', 'pigmentation', 'wrinkles', 'sensitivity'] as $score) {
                $table->unsignedTinyInteger($score)->nullable();
            }
            $table->text('concerns')->nullable();
            $table->text('recommendations')->nullable();
        });

        Schema::create('clinic_packages', function (Blueprint $table): void {
            $this->base($table);
            $table->string('name');
            $table->text('description')->nullable();
            $table->foreignId('treatment_id')->nullable()->constrained('clinic_treatments')->nullOnDelete();
            $table->unsignedSmallInteger('sessions_count')->default(1);
            $table->unsignedSmallInteger('validity_days')->default(180);
            $table->decimal('price', 12, 2)->default(0);
            $table->boolean('show_on_website')->default(true);
            $table->string('status', 20)->default('active');
        });

        Schema::create('clinic_products', function (Blueprint $table): void {
            $this->base($table);
            $table->string('type', 20)->default('product')->index();
            $table->string('name');
            $table->string('sku', 60)->nullable();
            $table->string('category', 80)->nullable();
            $table->decimal('price', 12, 2)->default(0);
            $table->decimal('cost_price', 12, 2)->nullable();
            $table->integer('stock_quantity')->default(0);
            $table->unsignedInteger('low_stock_threshold')->default(5);
            $table->date('expires_on')->nullable();
            $table->boolean('requires_prescription')->default(false);
            $table->string('status', 20)->default('active');
        });

        Schema::create('clinic_invoices', function (Blueprint $table): void {
            $this->base($table);
            $table->string('number', 30)->nullable()->unique();
            $table->string('idempotency_key', 64)->nullable()->unique();
            $table->foreignId('patient_id')->nullable()->constrained('clinic_patients')->nullOnDelete();
            $table->decimal('subtotal', 12, 2)->default(0);
            $table->decimal('discount', 12, 2)->default(0);
            $table->decimal('total', 12, 2)->default(0);
            $table->decimal('paid_amount', 12, 2)->default(0);
            $table->string('status', 20)->default('unpaid')->index();
            $table->dateTime('issued_at')->index();
            $table->string('notes', 1000)->nullable();
            $table->string('void_reason')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
        });

        Schema::create('clinic_invoice_items', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('invoice_id')->constrained('clinic_invoices')->cascadeOnDelete();
            $table->string('kind', 20);
            $table->foreignId('treatment_id')->nullable()->constrained('clinic_treatments')->nullOnDelete();
            $table->foreignId('product_id')->nullable()->constrained('clinic_products')->nullOnDelete();
            $table->foreignId('package_id')->nullable()->constrained('clinic_packages')->nullOnDelete();
            $table->string('description');
            $table->unsignedInteger('quantity');
            $table->decimal('unit_price', 12, 2);
            $table->decimal('amount', 12, 2);
            $table->timestamps();
        });

        Schema::create('clinic_payments', function (Blueprint $table): void {
            $this->base($table);
            $table->foreignId('invoice_id')->constrained('clinic_invoices')->cascadeOnDelete();
            $table->string('kind', 10)->default('payment');
            $table->decimal('amount', 12, 2);
            $table->string('method', 20);
            $table->string('reference')->nullable();
            $table->dateTime('paid_at')->index();
            $table->foreignId('received_by')->nullable()->constrained('users')->nullOnDelete();
        });

        Schema::create('clinic_patient_packages', function (Blueprint $table): void {
            $this->base($table);
            $this->patient($table);
            $table->foreignId('package_id')->nullable()->constrained('clinic_packages')->nullOnDelete();
            $table->foreignId('invoice_id')->nullable()->constrained('clinic_invoices')->nullOnDelete();
            $table->string('name');
            $table->unsignedSmallInteger('sessions_total');
            $table->decimal('price', 12, 2)->default(0);
            $table->date('purchased_on');
            $table->date('expires_on')->nullable();
            $table->string('status', 20)->default('active')->index();
        });

        Schema::create('clinic_treatment_sessions', function (Blueprint $table): void {
            $this->base($table);
            $this->patient($table);
            $this->staff($table);
            $table->foreignId('treatment_id')->nullable()->constrained('clinic_treatments')->nullOnDelete();
            $table->foreignId('patient_package_id')->nullable()->constrained('clinic_patient_packages')->nullOnDelete();
            $table->dateTime('performed_at')->index();
            $table->string('area')->nullable();
            $table->string('device_settings')->nullable();
            $table->text('notes')->nullable();
            $table->string('status', 20)->default('scheduled')->index();
        });

        Schema::create('clinic_photos', function (Blueprint $table): void {
            $this->base($table);
            $this->patient($table);
            $table->foreignId('treatment_id')->nullable()->constrained('clinic_treatments')->nullOnDelete();
            $table->string('stage', 10)->default('before');
            $table->date('taken_on');
            // On the private disk: patient photos are never publicly reachable.
            $table->string('image_path');
            $table->boolean('consent')->default(false);
            $table->string('notes', 1000)->nullable();
        });

        Schema::create('clinic_follow_ups', function (Blueprint $table): void {
            $this->base($table);
            $this->patient($table);
            $this->staff($table);
            $table->date('due_on')->index();
            $table->string('reason');
            $table->string('status', 20)->default('pending')->index();
            $table->text('outcome')->nullable();
        });

        Schema::create('clinic_stock_movements', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('product_id')->constrained('clinic_products')->cascadeOnDelete();
            $table->foreignId('invoice_id')->nullable()->constrained('clinic_invoices')->nullOnDelete();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('type', 20);
            $table->integer('change');
            $table->integer('balance');
            $table->string('note')->nullable();
            $table->timestamps();
        });

        Schema::create('clinic_expenses', function (Blueprint $table): void {
            $this->base($table);
            $table->string('title');
            $table->string('category', 60)->nullable();
            $table->decimal('amount', 12, 2);
            $table->date('spent_on')->index();
            $table->string('method', 20)->default('cash');
            $table->string('notes', 1000)->nullable();
        });

        Schema::create('clinic_notifications', function (Blueprint $table): void {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->string('module', 30)->default('dashboard');
            $table->string('title');
            $table->string('body')->nullable();
            $table->dateTime('read_at')->nullable()->index();
            $table->timestamps();
        });

        Schema::create('clinic_audit_logs', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('action', 60)->index();
            $table->string('module', 30)->index();
            $table->string('subject_uuid', 40)->nullable();
            $table->string('description');
            // Names of the changed fields only: the log never copies medical details.
            $table->json('changed_fields')->nullable();
            $table->string('ip', 45)->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        foreach ([
            'audit_logs', 'notifications', 'expenses', 'stock_movements', 'follow_ups', 'photos', 'treatment_sessions',
            'patient_packages', 'payments', 'invoice_items', 'invoices', 'products', 'packages', 'skin_assessments',
            'consultations', 'appointments', 'patients', 'treatments', 'staff', 'settings',
        ] as $table) {
            Schema::dropIfExists("clinic_{$table}");
        }

        Schema::table('users', fn (Blueprint $table) => $table->dropColumn('clinic_role'));
    }

    private function base(Blueprint $table): void
    {
        $table->id();
        $table->uuid('uuid')->unique();
        $table->timestamps();
        $table->softDeletes();
    }

    private function patient(Blueprint $table): void
    {
        $table->foreignId('patient_id')->constrained('clinic_patients')->cascadeOnDelete();
    }

    private function staff(Blueprint $table): void
    {
        $table->foreignId('staff_id')->nullable()->constrained('clinic_staff')->nullOnDelete();
    }
};
