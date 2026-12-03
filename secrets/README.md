# Docker secrets (local operator setup)

`docker-compose.prod.yml` reads six secret files from this directory.
They are git-ignored on purpose. Create them before the first `docker compose up`:

```
secrets/client_db_user.txt            # e.g. app_client
secrets/client_db_password.txt        # openssl rand -base64 24
secrets/admin_db_user.txt             # e.g. app_admin
secrets/admin_db_password.txt         # openssl rand -base64 24
secrets/admin_password_hash.txt       # Argon2id hash of the admin console password
secrets/session_secret.txt            # openssl rand -hex 32
```

Generate an Argon2id hash for the admin console password (run anywhere with python3 + argon2-cffi):

```bash
python -c "from argon2 import PasswordHasher; print(PasswordHasher().hash(input('admin password: ')))"
```

No trailing newline inside the files (Docker keeps the whole file as the value; a
trailing newline becomes part of the password). `scripts/security-check.sh` refuses to
commit these files and greps the tree for accidental secrets before each deploy.