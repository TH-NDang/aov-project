-- A build of the test server keeps changing until a market gets it, so what was recorded for it can be replaced until
-- then (ADR-052). Everything else stays as it was confirmed.
CREATE OR REPLACE FUNCTION patch.reject_catalog_change_mutation() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP = 'UPDATE'
    AND ROW(NEW.id, NEW.owner_id, NEW.ruleset_id, NEW.patch_variant_id)
      = ROW(OLD.id, OLD.owner_id, OLD.ruleset_id, OLD.patch_variant_id)
    AND EXISTS (
      SELECT 1 FROM patch.patch_variant variant
      WHERE variant.id = OLD.patch_variant_id AND variant.test_opened_on IS NOT NULL
        AND NOT EXISTS (
          SELECT 1 FROM patch.patch_release release
          JOIN patch.region market ON market.id = release.region_id
          WHERE release.patch_variant_id = variant.id AND release.status = 'SCHEDULED'
            AND market.lifecycle_state = 'ACTIVE' AND release.effective_at <= now()))
 THEN
  RETURN NEW;
 END IF;
 RAISE EXCEPTION 'Confirmed catalog changes are immutable';
END;
$$;
