-- sqlite3 :memory: < releases.sql
WITH releases(service, recovery_minutes) AS (
  VALUES ('sample', NULL), ('sample', 0)
)
SELECT service, COUNT(*) AS releases,
       ROUND(100.0 * COUNT(recovery_minutes) / COUNT(*), 1) AS failure_percent
FROM releases GROUP BY service ORDER BY service;
