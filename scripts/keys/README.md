# SSH Keys

SSH keys should be stored in `~/.cgd-keys/` (not in this repo).

## Setup

```bash
mkdir -p ~/.cgd-keys
# Copy keys from admin to ~/.cgd-keys/
chmod 600 ~/.cgd-keys/*
```

## Required Keys

| File | Server | Purpose |
|------|--------|---------|
| `cgd-tools.pem` | Tools server | Run RNA-Seq pipeline |
| `cgd-dev-ed25519` | Dev servers | Testing |
| `cgd-prod-ed25519` | Prod server | Live site |

Get the keys from admin. The dev and prod keys were replaced in November 2026; the old
`cgd-dev.pem` and `cgd-prod.pem` no longer work and can be deleted.
