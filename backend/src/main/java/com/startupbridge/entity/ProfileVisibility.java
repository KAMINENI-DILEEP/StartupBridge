package com.startupbridge.entity;

import java.util.Locale;

/** Who may discover and open a user's professional profile. */
public enum ProfileVisibility {
    VISIBLE,
    CONNECTIONS,
    HIDDEN;

    public static ProfileVisibility from(String value) {
        if (value == null || value.isBlank()) return VISIBLE;
        try {
            return valueOf(value.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("Choose Visible, Connections only, or Hidden.");
        }
    }
}
