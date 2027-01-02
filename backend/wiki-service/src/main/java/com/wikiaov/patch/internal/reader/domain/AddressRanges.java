package com.wikiaov.patch.internal.reader.domain;

import java.math.BigInteger;
import java.net.InetAddress;
import java.net.UnknownHostException;
import java.util.NavigableMap;
import java.util.Optional;
import java.util.TreeMap;
import java.util.regex.Pattern;
import java.util.stream.Stream;

/** The network addresses of some regions: ranges that do not overlap, each in one region. */
public final class AddressRanges {
    /** Anything else would be looked up as a host name. */
    private static final Pattern ADDRESS = Pattern.compile("\\d{1,3}(\\.\\d{1,3}){3}|[0-9A-Fa-f]*:[0-9A-Fa-f:.]*");

    private record Range(
            BigInteger last,
            String region
    ) {
    }

    /** By address length, then by first address: a short address is no part of the long ones. */
    private final NavigableMap<BigInteger, Range> shortAddresses = new TreeMap<>();
    private final NavigableMap<BigInteger, Range> longAddresses = new TreeMap<>();

    private AddressRanges() {
    }

    /** Reads lines of {@code first last region}; an empty line or one that starts with {@code #} says nothing. */
    public static AddressRanges read(Stream<String> lines) {
        var ranges = new AddressRanges();
        lines.filter(line -> !line.isBlank() && !line.startsWith("#")).forEach(ranges::add);
        return ranges;
    }

    private void add(String line) {
        String[] parts = line.split(" ");
        InetAddress first = parts.length == 3 ? parse(parts[0]).orElse(null) : null;
        InetAddress last = parts.length == 3 ? parse(parts[1]).orElse(null) : null;
        if (first == null || last == null) {
            throw new IllegalArgumentException("Not an address range: " + line);
        }
        of(first).put(number(first), new Range(number(last), parts[2]));
    }

    /** The region an address belongs to, or nothing for one outside them or for no address at all. */
    public Optional<String> regionOf(String address) {
        return parse(address).flatMap(value -> {
            var range = of(value).floorEntry(number(value));
            return range == null || range.getValue().last().compareTo(number(value)) < 0
                    ? Optional.empty()
                    : Optional.of(range.getValue().region());
        });
    }

    private NavigableMap<BigInteger, Range> of(InetAddress address) {
        return address.getAddress().length == 4 ? shortAddresses : longAddresses;
    }

    private static BigInteger number(InetAddress address) {
        return new BigInteger(1, address.getAddress());
    }

    private static Optional<InetAddress> parse(String address) {
        if (!ADDRESS.matcher(address).matches()) {
            return Optional.empty();
        }
        try {
            return Optional.of(InetAddress.getByName(address));
        } catch (UnknownHostException error) {
            return Optional.empty();
        }
    }
}
