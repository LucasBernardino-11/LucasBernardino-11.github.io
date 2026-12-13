## Context

Creating and removing access manually across many Linux servers leads to drift between machines and forgotten revocations.

## Solution

Three playbooks cover the access lifecycle:

- **`addUsuarios.yaml`**: creates the account, sets the password, group (default or provided) and `/bin/bash` shell, creates the `.ssh` directory and deploys the public key from `keys/<user>/.ssh/authorized_keys`;
- **`modUsuarios.yaml`**: changes user parameters, with or without a password change;
- **`remUsuarios.yaml`**: removes the account and its home directory.

All of them accept several users per run, can be limited to specific hosts and run in check mode (`--check`) before being applied.

## Lessons learned

- Using the same flow to grant and revoke access prevents forgotten accounts.
- Check mode (`--check`) makes it safe to run in production.
