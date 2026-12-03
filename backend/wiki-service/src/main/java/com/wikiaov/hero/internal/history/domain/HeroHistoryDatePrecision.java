package com.wikiaov.hero.internal.history.domain;

import java.time.LocalDate;

/** How much of a moment's date is known: the day, only the month, or only the year (ADR-044). */
public enum HeroHistoryDatePrecision {
    DAY,
    MONTH,
    YEAR;

    /** The date as stored: the first day of the month or year when only that much is known. */
    public LocalDate normalize(LocalDate date) {
        return switch (this) {
            case DAY -> date;
            case MONTH -> date.withDayOfMonth(1);
            case YEAR -> date.withDayOfYear(1);
        };
    }
}
