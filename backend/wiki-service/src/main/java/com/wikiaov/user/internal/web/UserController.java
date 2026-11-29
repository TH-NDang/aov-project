package com.wikiaov.user.internal.web;

import com.wikiaov.media.AvatarUploads;
import com.wikiaov.platform.ApiPaths;
import com.wikiaov.platform.PageSlice;
import com.wikiaov.platform.QueryParameters;
import com.wikiaov.user.internal.application.response.ProfileCards;
import com.wikiaov.user.internal.application.response.UserProfile;
import com.wikiaov.user.internal.profile.application.UserProfiles;
import com.wikiaov.user.internal.web.request.ProfileRequest;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class UserController implements UserApi {
    private final UserProfiles profiles;
    private final AvatarUploads avatars;

    public UserController(UserProfiles profiles, AvatarUploads avatars) {
        this.profiles = profiles;
        this.avatars = avatars;
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/users/me", version = "1")
    public UserProfile self(HttpServletRequest http) {
        QueryParameters.requireOnly(http, Set.of());
        return profiles.self();
    }

    @Override
    @PutMapping(path = ApiPaths.ROOT + "/users/me", version = "1")
    public UserProfile saveSelf(HttpServletRequest http, @RequestBody ProfileRequest body) {
        QueryParameters.requireOnly(http, Set.of());
        return profiles.saveSelf(body.toInput());
    }

    /** Public, outside `/users`, and never cached: the avatar URLs in it expire. */
    @Override
    @GetMapping(path = ApiPaths.ROOT + "/profile-cards", version = "1")
    public ResponseEntity<ProfileCards> cards(HttpServletRequest http, @RequestParam List<UUID> keys) {
        QueryParameters.requireOnly(http, Set.of("keys"));
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(profiles.cards(keys));
    }

    @Override
    @GetMapping(path = ApiPaths.ADMIN + "/users", version = "1")
    public PageSlice<UserProfile> list(HttpServletRequest http, @RequestParam(defaultValue = "") String search,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        QueryParameters.requireOnly(http, Set.of("search", "page", "size"));
        return profiles.list(search.strip(), page, size);
    }

    @Override
    @GetMapping(path = ApiPaths.ADMIN + "/users/{id}", version = "1")
    public UserProfile get(HttpServletRequest http, @PathVariable UUID id) {
        QueryParameters.requireOnly(http, Set.of());
        return profiles.get(id);
    }

    @Override
    @PutMapping(path = ApiPaths.ADMIN + "/users/{id}", version = "1")
    public UserProfile save(HttpServletRequest http, @PathVariable UUID id, @RequestBody ProfileRequest body) {
        QueryParameters.requireOnly(http, Set.of());
        return profiles.save(id, body.toInput());
    }

    public record AvatarRequest(
            @NotBlank @Size(max = 255) String fileName,
            @NotBlank String contentType,
            @Min(1) @Max(26214400) long sizeBytes
    ) {
    }

    @Override
    @PostMapping(path = ApiPaths.ROOT + "/users/me/avatar-uploads", version = "1")
    public AvatarUploads.Ticket upload(HttpServletRequest http, @RequestBody AvatarRequest body) {
        QueryParameters.requireOnly(http, Set.of());
        return avatars.begin(body.fileName(), body.contentType(), body.sizeBytes());
    }

    @Override
    @PostMapping(path = ApiPaths.ROOT + "/users/me/avatar-uploads/{id}/complete", version = "1")
    public AvatarUploads.Result complete(HttpServletRequest http, @PathVariable UUID id) {
        QueryParameters.requireOnly(http, Set.of());
        return avatars.complete(id);
    }
}
