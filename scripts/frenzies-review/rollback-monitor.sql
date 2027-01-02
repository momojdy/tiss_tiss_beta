-- Run as one transaction before rolling back practice operations.
-- Keep the private seven-day history until the operator exports it or
-- deliberately removes the table. Once stopped, retention stops too.
select cron.unschedule('frenzies_practice_monitor');
drop function frenzies_ops.sample_health();
