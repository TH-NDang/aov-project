package com.wikiaov.patch.internal.reader.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;

class AddressRangesTest {
    private static final Path TABLE = Path.of("src/main/resources/reader-region/address-ranges.txt");

    private final AddressRanges ranges = AddressRanges.read(Stream.of("# a note", "",
            "10.0.0.0 10.0.0.255 VN", "10.0.2.0 10.0.2.255 TH", "2001:db8:: 2001:db8::ffff ID"));

    @Test
    void anAddressBelongsToTheRangeItIsIn() {
        assertThat(ranges.regionOf("10.0.0.0")).contains("VN");
        assertThat(ranges.regionOf("10.0.0.255")).contains("VN");
        assertThat(ranges.regionOf("10.0.2.7")).contains("TH");
        assertThat(ranges.regionOf("2001:db8::1")).contains("ID");
        assertThat(ranges.regionOf("::ffff:10.0.2.7")).contains("TH");
    }

    @Test
    void anAddressOutsideThemHasNoRegion() {
        assertThat(ranges.regionOf("10.0.1.0")).isEmpty();
        assertThat(ranges.regionOf("9.255.255.255")).isEmpty();
        assertThat(ranges.regionOf("10.0.3.0")).isEmpty();
        assertThat(ranges.regionOf("2001:db8::1:0")).isEmpty();
        assertThat(ranges.regionOf("::1")).isEmpty();
    }

    @Test
    void aNameIsNeverLookedUp() {
        assertThat(ranges.regionOf("localhost")).isEmpty();
        assertThat(ranges.regionOf("999.1.1.1")).isEmpty();
        assertThat(ranges.regionOf("")).isEmpty();
    }

    @Test
    void aBrokenLineStopsTheReading() {
        assertThatThrownBy(() -> AddressRanges.read(Stream.of("10.0.0.0 VN")))
                .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("10.0.0.0 VN");
    }

    @Test
    void theTableKnowsTheLargeNetworksOfTheThreeRegions() throws IOException {
        try (Stream<String> lines = Files.lines(TABLE)) {
            var table = AddressRanges.read(lines);
            // VNPT, Viettel and FPT; AIS and True; Telkom and Indosat.
            assertThat(Stream.of("14.160.0.1", "27.64.0.1", "118.68.0.1", "2405:4800::1").map(table::regionOf))
                    .allSatisfy(region -> assertThat(region).contains("VN"));
            assertThat(Stream.of("49.228.0.1", "171.96.0.1").map(table::regionOf))
                    .allSatisfy(region -> assertThat(region).contains("TH"));
            assertThat(Stream.of("36.64.0.1", "114.120.0.1").map(table::regionOf))
                    .allSatisfy(region -> assertThat(region).contains("ID"));
            assertThat(Stream.of("8.8.8.8", "1.34.0.1", "127.0.0.1", "192.168.1.1").map(table::regionOf))
                    .allSatisfy(region -> assertThat(region).isEmpty());
        }
    }
}
