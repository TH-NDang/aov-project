package com.wikiaov.patch.internal.reader.infrastructure;

import com.wikiaov.patch.internal.reader.domain.AddressRanges;
import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.ClassPathResource;

@Configuration(proxyBeanMethods = false)
class AddressRangesConfiguration {

    /** The table in the repository, written by {@code scripts/reader-addresses.py}. */
    @Bean
    AddressRanges addressRanges() throws IOException {
        var table = new ClassPathResource("reader-region/address-ranges.txt");
        try (var lines = new BufferedReader(new InputStreamReader(table.getInputStream(), StandardCharsets.UTF_8))) {
            return AddressRanges.read(lines.lines());
        }
    }
}
