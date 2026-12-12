package com.wikiaov.media.internal.web;

import com.wikiaov.media.internal.capacity.application.CapacityCommands;
import com.wikiaov.media.internal.capacity.application.StorageCapacity;
import com.wikiaov.media.internal.capacity.application.StorageCapacityViews;
import com.wikiaov.media.internal.copies.application.SizedCopyProgress;
import com.wikiaov.platform.ApiPaths;
import com.wikiaov.platform.QueryParameters;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Set;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping(ApiPaths.ADMIN + "/storage")
class StorageAdminController implements StorageAdminApi {

    private final StorageCapacity capacity;
    private final SizedCopyProgress sizedCopies;

    StorageAdminController(StorageCapacity capacity, SizedCopyProgress sizedCopies) {
        this.capacity = capacity;
        this.sizedCopies = sizedCopies;
    }

    @Override
    @GetMapping(path = "/summary", version = "1")
    public StorageCapacityViews.Summary summary(HttpServletRequest http) {
        QueryParameters.requireOnly(http, Set.of());
        return capacity.summary();
    }

    @Override
    @PostMapping(path = "/estimates", version = "1")
    public StorageCapacityViews.Estimate estimate(@RequestBody CapacityCommands.EstimateCommand body) {
        return capacity.estimate(body.target(),
                body.files().stream().map(CapacityCommands.EstimateFileCommand::toFile).toList());
    }

    @Override
    @GetMapping(path = "/sized-copies", version = "1")
    public SizedCopyProgress.View sizedCopies(HttpServletRequest http) {
        QueryParameters.requireOnly(http, Set.of());
        return sizedCopies.read();
    }
}
