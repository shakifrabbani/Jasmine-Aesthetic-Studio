<?php

declare(strict_types=1);

namespace Tests\Unit;

use App\Support\Phone;
use Tests\TestCase;

class PhoneTest extends TestCase
{
    public function test_formatting_and_the_international_form_fold_to_one_key(): void
    {
        foreach (['03001234567', '0300-1234567', '0300 123 4567', '+92 300 1234567', '+923001234567', '0092 300 1234567', '923001234567', ' (0300) 1234567 '] as $typed) {
            $this->assertSame('03001234567', Phone::normalize($typed), $typed);
        }
    }

    public function test_different_digits_stay_different_numbers(): void
    {
        $this->assertNotSame(Phone::normalize('03001234567'), Phone::normalize('03001234568'));
        // A local number that merely contains the country code later on is untouched.
        $this->assertSame('04292123456', Phone::normalize('042-92123456'));
        $this->assertNull(Phone::normalize('---'));
        $this->assertNull(Phone::normalize(null));
    }

    public function test_what_counts_as_a_real_number(): void
    {
        foreach (['03001234567', '+92 300 1234567', '(042) 3576-1234', '0300.123.4567'] as $ok) {
            $this->assertNull(Phone::problem($ok), $ok);
        }

        foreach (['', 'abc', '0300 12x4567', '12345', '0000000000', '1111111111', '1234567890123456', '+92-300-1234567 ext 9'] as $bad) {
            $this->assertNotNull(Phone::problem($bad), $bad);
        }
    }

    public function test_the_rules_follow_configuration(): void
    {
        config(['pos.phone.country_code' => '44', 'pos.phone.min_digits' => 7]);

        $this->assertSame('07700900123', Phone::normalize('+44 7700 900123'));
        $this->assertSame('923001234567', Phone::normalize('+92 300 1234567'));
        $this->assertNull(Phone::problem('1234567'));
    }
}
