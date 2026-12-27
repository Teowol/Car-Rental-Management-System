ALTER TABLE loyalty_transactions
  DROP CHECK loyalty_delta_valid,
  MODIFY COLUMN reason ENUM('earned','reversed','redeemed','returned') NOT NULL,
  ADD CONSTRAINT loyalty_delta_valid CHECK (
    (reason = 'earned' AND points_delta >= 0) OR
    (reason = 'reversed' AND points_delta <= 0) OR
    (reason = 'redeemed' AND points_delta < 0) OR
    (reason = 'returned' AND points_delta > 0)
  );
