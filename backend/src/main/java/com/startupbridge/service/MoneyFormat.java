package com.startupbridge.service;

import java.util.Locale;

/**
 * Shared currency/amount formatting helpers.
 *
 * <p>Kept separate from the removed AI matching engine so that non-matching
 * features (startup intelligence, funding readiness, reports) can still render
 * rupee amounts consistently without depending on matching code.</p>
 */
public final class MoneyFormat {

    private MoneyFormat() {
    }

    /**
     * Formats a rupee amount in a short human-readable form.
     *
     * <p>Examples: {@code 25000000 -> "2.5 Cr"}, {@code 450000 -> "4.5 L"},
     * {@code 12000 -> "12000"}.</p>
     */
    public static String fmt(Long val) {
        if (val == null) {
            return "0";
        }

        if (val >= 10000000L) {
            return String.format(Locale.US, "%.1f Cr", val / 10000000.0)
                    .replace(".0 Cr", " Cr");
        }

        if (val >= 100000L) {
            return String.format(Locale.US, "%.1f L", val / 100000.0)
                    .replace(".0 L", " L");
        }

        return String.valueOf(val);
    }
}
