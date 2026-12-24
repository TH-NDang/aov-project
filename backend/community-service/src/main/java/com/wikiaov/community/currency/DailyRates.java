package com.wikiaov.community.currency;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Collection;
import java.util.Map;

/** The stored exchange rates, for modules that compare amounts written in different currencies. */
public interface DailyRates {
    /**
     * Units of each currency one US dollar bought, by day and then by currency code such as VND. A currency without a
     * rate on or before a day is left out of that day.
     */
    Map<LocalDate, Map<String, BigDecimal>> unitsPerUsd(Collection<LocalDate> days);
}
