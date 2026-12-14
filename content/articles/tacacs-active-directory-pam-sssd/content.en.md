If your team logs in to switches, routers and firewalls with local accounts, you know the problem: every device has its own user list, nobody is quite sure who still has access, and when someone leaves the company you have to remember to remove their account on each device.

TACACS+ solves centralization. The catch is that **tac_plus**, the most widely used TACACS+ server on Linux, **doesn't talk to Active Directory**: users and permissions are written by hand in `tac_plus.conf`.

In this tutorial you'll build an integration where:

- users log in to network devices with **their AD password**;
- the **AD group** sets the privilege level (administrator or read-only in this example, but you can add as many profiles as you need);
- whoever leaves the group **loses access automatically**, with no one editing files;
- local break-glass accounts keep working if AD goes down.

All the code is in the [tacacs-ad-integration](https://github.com/LucasBernardino-11/tacacs-ad-integration) repository (MIT license).

## How it works

The idea is to split the work between pieces, each doing what it does best:

| Piece | Responsibility |
| --- | --- |
| **SSSD** | Lets Linux "see" AD users and groups |
| **PAM** | Validates the password: local account first, then AD |
| **tac_plus** | Answers the network device and sets the privilege |
| **Sync script** | Reads AD groups and regenerates `tac_plus.conf` every 10 minutes |

```mermaid
flowchart LR
  U[Administrator] -->|SSH| E[Switch / Router]
  E -->|TACACS+ TCP 49| T[tac_plus]
  T -->|login = PAM| P[PAM + SSSD]
  P -->|Kerberos| AD[(Active Directory)]
  S[tacacs-ad-sync.sh] -->|reads groups| AD
  S -->|generates and validates| T
```

The key is tac_plus's `login = PAM` directive: instead of storing the password in its file, it asks PAM, and PAM asks AD. **Authentication** (passwords) stays in AD, and the script only has to handle **authorization** (which group each user gets).

## Prerequisites

- A Linux server. The project was tested on **CentOS 7** and should work on RHEL, Rocky and Alma 8/9 with minor adjustments.
- **tac_plus with PAM support** (Shrubbery's version, `F4.0.4.x`).
- An AD account allowed to join machines to the domain.
- Server DNS pointing to the domain controllers.
- **Clock synchronized** with AD (chrony/NTP). Kerberos rejects logins with more than a 5-minute skew.
- Two AD groups: `tacacs-administrador` (admins) and `tacacs-leitura` (read-only).

In the examples, the domain is `exemplo.com.br`. Replace it with yours. All commands run as **root**.

## 1. Join the server to AD

```bash
yum install -y realmd sssd oddjob oddjob-mkhomedir adcli samba-common-tools krb5-workstation
# EL8/EL9: dnf install -y ...

realm discover exemplo.com.br
realm join -U administrador exemplo.com.br
systemctl enable --now sssd realmd
```

`realm join` generates `/etc/sssd/sssd.conf`. You only need to add **one line** to the domain section:

```ini
[domain/exemplo.com.br]
# ...what realm join generated...
enumerate = True
```

> This is the detail that breaks the integration most often. Without `enumerate = True`, `getent passwd` doesn't list AD users and the sync script finds no one.

```bash
systemctl restart sssd
id joao.silva@exemplo.com.br               # should show AD groups
getent passwd | grep '@exemplo.com.br'     # should list users
```

Only move on once both commands return the expected output.

## 2. Install tac_plus

Install **Shrubbery's tac_plus with PAM support**, from your distribution's package or from source, then check:

```bash
which tac_plus
tac_plus -v
systemctl status tac_plus
```

> On Debian/Ubuntu, the `tacacs+` package uses `/etc/tacacs+/tac_plus.conf` and the `tacacs_plus` service. Just adjust those paths in the script's configuration file (step 4).

## 3. Configure PAM

When a user has `login = PAM`, tac_plus uses the PAM service named `tac_plus`. Create `/etc/pam.d/tac_plus`:

```text
#%PAM-1.0
auth     sufficient  pam_unix.so
auth     sufficient  pam_sss.so use_first_pass
auth     required    pam_deny.so

account  sufficient  pam_unix.so
account  sufficient  pam_sss.so
account  required    pam_deny.so
```

Order matters: `pam_unix` comes first so **local break-glass accounts** work even if AD is down. If the account isn't local, `pam_sss` validates it against AD. If neither accepts, `pam_deny` rejects it.

## 4. The sync script

This is the piece that turns AD groups into TACACS+ permissions. It's worth understanding the logic before installing it, because you can adapt it to other scenarios.

**a) List domain users**, skipping machine accounts (ending in `$`):

```bash
getent passwd | cut -d: -f1 \
  | awk -v d="@exemplo.com.br" 'index(tolower($0), d) && $0 !~ /\$/' \
  | sort -u
```

**b) Classify each user by group**:

```bash
grupos="$(id -nG "$usuario")"
if pertence_ao_grupo "$grupos" "tacacs-administrador"; then grupo_tacacs="tacacs-administrador"
elif pertence_ao_grupo "$grupos" "tacacs-leitura";     then grupo_tacacs="tacacs-leitura"
else                                                        grupo_tacacs="DEFAULT"
fi
```

**c) Generate each user's entry**, with no password, delegating to PAM:

```text
user = "joao.silva@exemplo.com.br" {
    member = tacacs-administrador
    login = PAM
}
```

**d) Assemble the final file** with the key, the fixed groups and the users. Groups define the privilege level, and `DEFAULT` denies access to anyone outside the authorized groups:

```text
group = tacacs-administrador {
    default service = permit
    service = exec { priv-lvl = 15 }
}

group = tacacs-leitura {
    default service = permit
    service = exec { priv-lvl = 7 }
}

group = DEFAULT {
    default service = deny
}
```

**e) Apply safely.** This is what makes it safe to automate an authentication service:

- the new file is **validated with `tac_plus -P`** first; on a syntax error, the current configuration is kept;
- if the content **hasn't changed**, the service **isn't restarted**;
- if it changed, the previous file is saved to `/etc/tacacs+/backup/` before the swap;
- a `flock` prevents two runs at once (timer and manual run).

### Installation

```bash
git clone https://github.com/LucasBernardino-11/tacacs-ad-integration.git
cd tacacs-ad-integration

install -m 750 scripts/tacacs-ad-sync.sh /usr/local/bin/tacacs-ad-sync.sh
mkdir -p /etc/tacacs+
install -m 600 config/tacacs-ad-sync.conf.example /etc/tacacs+/tacacs-ad-sync.conf
vi /etc/tacacs+/tacacs-ad-sync.conf
```

In the configuration file, set at least the domain and the key. Group names and privilege levels live there too, so you never need to edit the script:

```bash
AD_DOMAIN="exemplo.com.br"
TACACS_KEY="REPLACE-WITH-A-STRONG-KEY"    # generate with: openssl rand -base64 32
ADMIN_GROUP="tacacs-administrador"
READ_GROUP="tacacs-leitura"
ADMIN_PRIV=15
READ_PRIV=7
```

Back up the current `tac_plus.conf` and run the first sync by hand:

```bash
cp -p /etc/tac_plus.conf /root/tac_plus.conf.before-integration
/usr/local/bin/tacacs-ad-sync.sh
```

On the first run, the script creates `/etc/tacacs+/grupos_fixos.conf` with the default groups and a `netadmin` group for local break-glass accounts. That file is yours from then on: the script never overwrites it.

### Need more profiles than admin and read-only?

The two groups in this tutorial are just an example. You can create as many profiles as you need, such as an operations profile (level 10) or a tier-1 support profile. For each new profile:

**1. Create the group in AD**, for example `tacacs-operacao`.

**2. Declare the group and level** in `/etc/tacacs+/tacacs-ad-sync.conf`:

```bash
OPER_GROUP="tacacs-operacao"
OPER_PRIV=10
```

**3. Add the group to the classification** in `tacacs-ad-sync.sh`. The order of the `elif` branches sets the priority when someone is in more than one group, so go from highest to lowest:

```bash
if pertence_ao_grupo "$grupos" "$ADMIN_GROUP"; then
    grupo_tacacs="$ADMIN_GROUP"; admins=$((admins + 1))
elif pertence_ao_grupo "$grupos" "$OPER_GROUP"; then
    grupo_tacacs="$OPER_GROUP"
elif pertence_ao_grupo "$grupos" "$READ_GROUP"; then
    grupo_tacacs="$READ_GROUP"; leitura=$((leitura + 1))
else
    ...
fi
```

**4. Set the group's privilege** in `/etc/tacacs+/grupos_fixos.conf`. That file is only generated on the first run, so the new block has to be added by hand:

```text
group = tacacs-operacao {
    default service = permit
    service = exec {
        priv-lvl = 10
    }
}
```

**5. Run the sync** (`systemctl start tacacs-sync.service`). The script validates the syntax before applying, so a typo won't take the service down.

On the device, remember to define which commands each intermediate level can run. On Cisco IOS, that's done with `privilege exec level`.

## 5. Schedule with a systemd timer

Instead of cron, use a systemd service + timer pair, which gives you logs in `journalctl` and won't run if SSSD isn't up:

```ini
# /etc/systemd/system/tacacs-sync.service
[Unit]
Description=Sync Active Directory users into TACACS+
After=network-online.target sssd.service
Requires=sssd.service

[Service]
Type=oneshot
ExecStart=/usr/local/bin/tacacs-ad-sync.sh
```

```ini
# /etc/systemd/system/tacacs-sync.timer
[Timer]
OnBootSec=1min
OnUnitActiveSec=10min
Persistent=true

[Install]
WantedBy=timers.target
```

```bash
systemctl daemon-reload
systemctl enable --now tacacs-sync.timer
systemctl list-timers | grep tacacs-sync
```

To apply a group change right away, without waiting for the timer:

```bash
sss_cache -E                          # clear the SSSD cache
systemctl start tacacs-sync.service
journalctl -u tacacs-sync.service -n 20
```

## 6. Open port 49

```bash
firewall-cmd --permanent --add-port=49/tcp
firewall-cmd --reload
```

Whenever possible, restrict port 49 to the device management network.

## 7. Configure the device (Cisco IOS)

> **Before enabling AAA**, create a local user and keep a session open until you confirm TACACS+ login works. That's how you avoid locking yourself out.

```text
username contingencia privilege 15 secret <STRONG_LOCAL_PASSWORD>

aaa new-model

tacacs server TACACS-AD
 address ipv4 <SERVER_IP>
 key <KEY>

aaa group server tacacs+ TACACS-AD-GRP
 server name TACACS-AD

aaa authentication login default group TACACS-AD-GRP local
aaa authorization exec default group TACACS-AD-GRP local if-authenticated
aaa accounting exec default start-stop group TACACS-AD-GRP
aaa accounting commands 15 default start-stop group TACACS-AD-GRP
```

The trailing `local` on the authentication and authorization lines is the safety net: if the TACACS+ server doesn't answer, the device falls back to the local account.

Users log in with the SSSD format: `joao.silva@exemplo.com.br`.

## 8. Test

```bash
ss -tlnp | grep :49                       # is tac_plus listening?
nc -zv <server_ip> 49                     # from the devices' network
id joao.silva@exemplo.com.br              # is the user in the right group?
grep -A3 'joao.silva@exemplo.com.br' /etc/tac_plus.conf
su - joao.silva@exemplo.com.br            # does the password pass PAM/AD?
tail -f /var/log/secure /var/log/tac_plus.acct
```

Then log in to a device with a user from each group and check the level with `show privilege`.

## Common issues

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| "no domain users found" | Missing `enumerate = True` or SSSD stopped | Fix `sssd.conf` and check `getent passwd` |
| User just added to a group doesn't show up | SSSD cache | `sss_cache -E && systemctl restart sssd`, then sync |
| Correct password, login still fails | Clock skew (Kerberos) or mismatched key | Compare `date` with AD and check the `key` on both sides |
| `tac_plus` won't start after editing `grupos_fixos.conf` | Syntax error | `tac_plus -P -C /etc/tac_plus.conf` shows the line |
| Device can't reach the server | Firewall or routing | `nc -zv <ip> 49` from the management network |

## Day-to-day operations

Once it's running, access management moves from the server to AD:

- **grant admin access:** add the user to `tacacs-administrador`;
- **grant read-only access:** add the user to `tacacs-leitura`;
- **revoke access:** remove the user from both groups or disable the AD account;
- **roll back a configuration:** copy a file from `/etc/tacacs+/backup/`.

> Don't edit `/etc/tac_plus.conf` by hand: it's regenerated on every sync. Fixed settings go in `/etc/tacacs+/grupos_fixos.conf`.

## Security

- Files containing the TACACS+ key (`tacacs-ad-sync.conf` and `tac_plus.conf`) should be `chmod 600`, owned by `root`.
- Use a long, random key (`openssl rand -base64 32`).
- Always keep a local break-glass account on the devices and in the `netadmin` group.
- Restrict port 49/TCP to the management network.

## Next steps

The project welcomes contributions, especially:

- examples for other vendors (Juniper, Huawei, MikroTik, Fortinet, Datacom);
- testing on other distributions;
- more privilege levels and per-command authorization.

Full code, examples and the manual are at [github.com/LucasBernardino-11/tacacs-ad-integration](https://github.com/LucasBernardino-11/tacacs-ad-integration). If you deploy it in your environment, let me know how it went.
