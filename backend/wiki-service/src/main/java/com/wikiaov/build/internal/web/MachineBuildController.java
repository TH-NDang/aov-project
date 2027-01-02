package com.wikiaov.build.internal.web;

import com.wikiaov.build.internal.machine.application.MachineBuildCommands.ApproveMachineBuilds;
import com.wikiaov.build.internal.machine.application.MachineBuildCommands.ImportRun;
import com.wikiaov.build.internal.machine.application.MachineBuildCommands.ReviewMachineBuild;
import com.wikiaov.build.internal.machine.application.MachineBuildViews;
import com.wikiaov.build.internal.machine.application.MachineBuilds;
import com.wikiaov.platform.ApiPaths;
import com.wikiaov.platform.PageSlice;
import com.wikiaov.platform.QueryParameters;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping(ApiPaths.ADMIN + "/machine-build-runs")
public class MachineBuildController implements MachineBuildApi {
    private final MachineBuilds builds;

    public MachineBuildController(MachineBuilds builds) {
        this.builds = builds;
    }

    @Override
    @GetMapping(version = "1")
    public PageSlice<MachineBuildViews.Run> list(@RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size, HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of("page", "size"));
        return builds.list(page, size);
    }

    @Override
    @PostMapping(version = "1")
    @ResponseStatus(HttpStatus.CREATED)
    public MachineBuildViews.RunDetail importRun(@RequestBody ImportRun body) {
        return builds.importRun(body);
    }

    @Override
    @GetMapping(path = "/{runId}", version = "1")
    public MachineBuildViews.RunDetail detail(@PathVariable UUID runId, HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of());
        return builds.detail(runId);
    }

    @Override
    @PutMapping(path = "/{runId}/builds/{buildId}", version = "1")
    public MachineBuildViews.Reviewed review(@PathVariable UUID runId, @PathVariable UUID buildId,
            @RequestBody ReviewMachineBuild body) {
        return builds.review(runId, buildId, body);
    }

    @Override
    @PostMapping(path = "/{runId}/approvals", version = "1")
    public MachineBuildViews.Reviewed approve(@PathVariable UUID runId, @RequestBody ApproveMachineBuilds body) {
        return builds.approve(runId, body);
    }

    @Override
    @DeleteMapping(path = "/{runId}", version = "1")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID runId, @RequestParam long expectedVersion) {
        builds.delete(runId, expectedVersion);
    }
}
