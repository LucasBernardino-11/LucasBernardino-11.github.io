## Context

In Proxmox VE clusters with dozens of VMs and containers, answering everyday questions means pulling data from several places: which node is overloaded, where a VM can be moved without overloading the target, which machines have too much or too little capacity, and whether any disk or RAID controller is showing signs of failure.

ProxSentinel started as a command-line script (`recomenda_pve.py`) that only produced migration recommendations. It grew into a full dashboard with history, a web interface, reports and Zabbix integration.

## Goals

- Bring cluster capacity and health into a single dashboard.
- Recommend actions (migration, rightsizing, performance tuning) with ready-to-run commands, **without executing anything automatically**.
- Build on the existing Zabbix: read months of history and send each problem back as its own trigger, instead of creating a second alerting console.
- Run as a single container with read-only access to Proxmox.

## Solution

A **Python 3.12 + FastAPI** application packaged with **Docker Compose**, storing data in **SQLite**. Collection uses the Proxmox API with a `PVEAuditor` (read-only) token at configurable intervals.

| Screen | What it delivers |
| --- | --- |
| Overview | Per-node cards, 24 h charts, migrations and problems |
| Problems | Node offline or without quorum, high CPU/RAM/IO wait, overcommit, full storage or storage forecast to fill, failed backups (vzdump), HA errors |
| Migrations | Which VM/CT to move, where, predicted effect on source and target, and the command (`qm migrate`, `pct migrate`, `ha-manager migrate`) |
| Rightsizing | Allocated RAM and vCPU compared with actual usage over 15 to 90 days, with a suggested new size |
| Hardware | SMART, ZFS, Dell (MegaCli) and HP (hpacucli/ssacli) controllers, IPMI, SEL, ECC and kernel log errors, over SSH |
| Performance | RAID controller, cache, I/O, memory, CPU, network and VM tuning, with a commented `.sh` script per node |
| Reports | 24 h, 7 and 30 days, as PDF or scheduled email (HTML + CSV) |

## Architecture

- **Collector:** queries the Proxmox API (nodes, guests, storage, tasks, HA, Ceph) and stores time series in SQLite.
- **Hardware:** every 15 minutes, connects to each node over SSH and runs a read-only script (`smartctl`, `zpool status`, `journalctl -k`, `ipmitool`, MegaCli, hpacucli/ssacli).
- **Analysis:** problem, migration, rightsizing and performance rules applied to average usage.
- **Zabbix, read:** through the API, uses the CPU and memory measured by the agent inside each VM and each node's peak hour (p95 of hourly averages).
- **Zabbix, send:** using the `zabbix_sender` protocol (trapper items), each problem becomes a trigger that closes on its own when the problem clears. The import template is included.

## Implementation details

Migration suggestions follow conservative rules:

- they use **average** usage over recent minutes, not instantaneous values, so they don't react to spikes;
- the target must have **all the storage** used by the guest's disks and stay below CPU, RAM and IO wait limits **after** the migration;
- each suggestion accounts for the previous ones, so everything isn't sent to the same node;
- with Zabbix integrated, a node that is idle now but saturates every day at the same time is no longer suggested as a target;
- VMs with `hostpci`/`usb` devices are flagged as non-migratable.

```bash
# Read-only token used for collection
pveum user add monitor@pve --comment "ProxSentinel"
pveum acl modify / --users monitor@pve --roles PVEAuditor
pveum user token add monitor@pve central --privsep 0
```

A demo mode (`PVE_MOCK=1`) starts the application with a simulated 4-node cluster and 24 h of history, useful for evaluating the interface without connecting to production. The screenshots on this page were taken in that mode.

## Lessons learned

- Good recommendations are conservative: averages instead of peaks, checking the target after the change, and no automatic actions.
- Integrating with the monitoring tool the team already uses (Zabbix) is worth more than building a new alerting console.
