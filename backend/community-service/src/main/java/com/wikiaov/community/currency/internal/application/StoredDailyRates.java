package com.wikiaov.community.currency.internal.application;

import com.wikiaov.community.currency.DailyRates;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Collection;
import java.util.HashMap;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

/** Reads the days in the slices the rate history answers. */
@Component
class StoredDailyRates implements DailyRates {
    private final ExchangeRates rates;

    StoredDailyRates(ExchangeRates rates) {
        this.rates = rates;
    }

    @Override
    public Map<LocalDate, Map<String, BigDecimal>> unitsPerUsd(Collection<LocalDate> days) {
        var asked = days.stream().distinct().toList();
        var found = new HashMap<LocalDate, Map<String, BigDecimal>>();
        for (int start = 0; start < asked.size(); start += ExchangeRates.MAX_DAYS) {
            var slice = asked.subList(start, Math.min(start + ExchangeRates.MAX_DAYS, asked.size()));
            rates.on(slice).days().forEach(day -> found.put(day.on(), day.rates().stream()
                    .collect(Collectors.toMap(ExchangeRates.Rate::currency, ExchangeRates.Rate::unitsPerUsd))));
        }

        return found;
    }
}
