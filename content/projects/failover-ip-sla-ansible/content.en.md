## Context

Linux servers with two outbound paths (a primary link and a backup) need to switch routes on their own when the primary can no longer reach important destinations. Network devices do this with IP-SLA. On Linux there is no ready-made equivalent that checks **real destinations** rather than just the gateway.

## Problem

- Detect failure by what matters: losing reachability to critical destinations, not just the gateway going silent.
- Switch routes without manual intervention and return to the primary link once it recovers.
- Deploy and operate the same mechanism across multiple servers and sites, each with its own gateways and destinations.
- Make the failover state visible in monitoring.

## Solution

An **IP-SLA agent** installed by an Ansible role, with its scripts rendered from **Jinja2** templates:

- `ip-sla-check.sh` probes the tracked destinations **in parallel** through the primary link's interface and considers the link healthy when at least `min_ok` destinations respond;
- `ip-sla-switch.sh` applies the primary or backup route based on the result and logs the decision to syslog (`logger -t ip-sla`);
- a **systemd timer** runs the check at the configured interval;
- routes live in a dedicated table (`rt2`), selected by a **policy rule** (`ip rule`) created by its own systemd service;
- the deployment removes Keepalived, if present, so two mechanisms don't compete for the route.

## Architecture

```text
systemd timer ─► ip-sla-switch.sh ─► ip-sla-check.sh (parallel ping to destinations)
                        │
            ok ─────────┼──────── fail
            ▼                      ▼
   route via primary gateway   route via backup gateway
            └──── table rt2 + ip rule (policy routing) ────┘
```

Variables live in `group_vars`: global values in `all.yml` and site-specific settings in group files that override them.

```yaml
ip_sla:
  table_name: "rt2"
  table_id: 200
  policy_rule_priority: 1000
  gw_primary: "<primary gateway>"
  gw_backup: "<backup gateway>"
  tracked_dests: ["<destination 1>", "<destination 2>", "<destination 3>"]
  min_ok: 1
  timer_every: "30s"
```

## Implementation details

Day-to-day operations are also handled by playbooks:

| Playbook | Purpose |
| --- | --- |
| `deploy_ip_sla_timer.yml` | Installs the agent and systemd units and applies the correct route right away |
| `force_primary.yml` / `force_backup.yml` | Manually forces one of the paths |
| `reset_ip_sla.yml` | Resets state, with `prime_mode=backup` or `none` |
| `deactivate_failover.yml` | Disables failover without uninstalling |
| `show_rt2.yml` | Generates an HTML report of the routing table |
| `clear_table.yml` / `uninstall_ip_sla.yaml` | Cleanup and full removal |
| `deploy_monitoring_zabbix.yml` / `deploy_monitoring_gw.yml` | Installs the checks used by Zabbix |

## Lessons learned

- Probing real destinations, in parallel and with a minimum threshold, avoids switching routes on a single lost packet.
- Separating code (roles and templates) from data (`group_vars`) lets the same solution be reused across sites.
- Operational playbooks (force, reset, disable) matter as much as the deployment itself.

> Real addresses and names from the production environment have been omitted. The code is in a private repository.
