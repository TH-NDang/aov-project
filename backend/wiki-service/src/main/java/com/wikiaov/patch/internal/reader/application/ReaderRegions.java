package com.wikiaov.patch.internal.reader.application;

import com.wikiaov.patch.internal.application.response.ReaderRegionView;
import com.wikiaov.patch.internal.reader.domain.AddressRanges;
import org.springframework.stereotype.Service;

/** Tells a reader's region by their network address, which is neither stored nor logged here (ADR-106). */
@Service
public class ReaderRegions {
    private final AddressRanges addresses;

    public ReaderRegions(AddressRanges addresses) {
        this.addresses = addresses;
    }

    public ReaderRegionView at(String address) {
        return new ReaderRegionView(addresses.regionOf(address).orElse(null));
    }
}
