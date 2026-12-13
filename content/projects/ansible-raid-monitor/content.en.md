## Context

In a fleet with both HP and Dell servers, each vendor uses a different tool to query the RAID controller. Checking arrays, disks and batteries server by server is slow and easy to forget.

## Solution

An Ansible playbook that, on each host:

- **detects the available tool**: `hpacucli`, `ssacli` or `hpssacli` for HP Smart Array, and `MegaCli64` for Dell/LSI MegaRAID;
- collects the **server model** with `dmidecode`;
- extracts controller model and firmware, battery/cache status, RAID level and state, and disk status;
- consolidates everything into a single **HTML report**, with sorted and cached-collection variants.

## Lessons learned

- Detecting the vendor at runtime allows a single playbook for the whole fleet.
- The same MegaCli and ssacli knowledge was later reused in [ProxSentinel](../proxsentinel/)'s hardware checks.
