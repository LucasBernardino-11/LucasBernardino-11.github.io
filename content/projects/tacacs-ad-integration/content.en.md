> **Want to build it yourself?** Read the [step-by-step tutorial](/en/articles/tacacs-active-directory-pam-sssd/).

## Context

Administrative access to switches, routers and firewalls often lives in scattered local accounts that are hard to audit and revoke. TACACS+ centralizes access, but **tac_plus has no native Active Directory integration**: users and permissions have to be maintained by hand in its configuration file.

## Goals

- Use the **same AD password** to log in to network devices.
- Set the privilege level by **AD group**, without editing tac_plus manually.
- Remove access automatically when someone leaves the group.
- Keep local break-glass accounts working if AD becomes unavailable.

## Solution

The solution combines three pieces:

- **PAM + SSSD** validate the user's password directly against AD (the Linux server joins the domain with `realm join`);
- **tac_plus** handles authorization, with `login = PAM` for each user;
- the **`tacacs-ad-sync.sh`** script, scheduled by a **systemd timer**, reads AD groups and regenerates `tac_plus.conf`.

| AD group | TACACS+ group | Privilege |
| --- | --- | --- |
| `tacacs-administrador` | `tacacs-administrador` | 15 |
| `tacacs-leitura` | `tacacs-leitura` | 7 |
| neither | `DEFAULT` | access denied |

## Implementation details

On each run, the script:

1. lists domain users with `getent passwd`, skipping machine accounts;
2. looks up each user's groups with `id` and classifies their access;
3. generates a `user = "..." { member = ...; login = PAM }` entry per user;
4. merges header, fixed groups (including the local break-glass group) and users into a new `tac_plus.conf`;
5. **validates the syntax with `tac_plus -P`** and keeps the current configuration if there's an error;
6. backs up and restarts the service only when the file actually changed.

The `tac_plus` PAM service tries the local account first (`pam_unix`) and then AD (`pam_sss`), keeping break-glass access available. Group names, privilege levels and paths live in a configuration file, so the script never needs editing.

```bash
cp systemd/tacacs-sync.service systemd/tacacs-sync.timer /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now tacacs-sync.timer
```

The repository includes examples for `sssd.conf`, PAM, the generated `tac_plus.conf` and Cisco IOS AAA configuration, plus testing, operations and troubleshooting guides.

## Lessons learned

- Validating the generated configuration before applying it is what makes it safe to automate an authentication service.
- Details such as `enumerate = True` in SSSD and clock sync with AD (Kerberos) decide whether the integration works.
- Published as open source (MIT license) for the community.
