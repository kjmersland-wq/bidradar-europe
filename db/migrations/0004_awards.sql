ALTER TABLE notices ADD COLUMN awarded_supplier TEXT;
ALTER TABLE notices ADD COLUMN awarded_value_minor INTEGER;
CREATE INDEX notices_buyer ON notices(buyer_name);
CREATE INDEX notices_supplier ON notices(awarded_supplier);
