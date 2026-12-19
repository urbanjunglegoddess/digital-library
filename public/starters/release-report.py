"""Run python3 release-report.py [deployments.csv] using a Digital Library export."""
import csv
import sys
from collections import Counter
from pathlib import Path

def report(rows):
    totals, failures = Counter(), Counter()
    for row in rows:
        service = row["service"]
        totals[service] += 1
        failures[service] += int(row["recovery_minutes"].strip() != "")
    print("# Release summary")
    for name, count in totals.most_common():
        print(f"- {name} — {count} releases, {failures[name]/count:.1%} failed")

if __name__ == "__main__":
    if len(sys.argv) > 1:
        with Path(sys.argv[1]).open(encoding="utf-8-sig", newline="") as data:
            report(csv.DictReader(data))
    else:
        report([{"service": "sample", "recovery_minutes": s} for s in ("", "0")])
