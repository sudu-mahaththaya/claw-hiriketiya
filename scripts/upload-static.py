#!/usr/bin/env python3
"""Upload a static build to an FTP host using environment variables only.

Set FTP_USER and FTP_PASS before running. FTP_HOST defaults to InfinityFree's IPv4-only
server. Credentials are never stored in this file or in the repository.
"""
import ftplib
import os
import sys
from pathlib import Path

source = Path(os.environ.get("STATIC_DIR", "dist-infinityfree"))
host = os.environ.get("FTP_HOST", "185.27.134.11")
user = os.environ.get("FTP_USER", "")
password = os.environ.get("FTP_PASS", "")
remote_dir = os.environ.get("FTP_DIR", "htdocs")

if not user or not password:
    print("Set FTP_USER and FTP_PASS in your environment before running this script.")
    sys.exit(2)
if not source.is_dir():
    print(f"Static build directory not found: {source}")
    sys.exit(2)

ftp = ftplib.FTP(timeout=45)
ftp.connect(host, 21)
ftp.login(user, password)
ftp.cwd(remote_dir)
print(f"Connected to {host}; uploading {source} to {remote_dir}")

files = sorted(p for p in source.rglob("*") if p.is_file())
done = 0
failed = []
dirs = sorted({p.relative_to(source).parent.as_posix() for p in files if p.relative_to(source).parent != Path(".")})
for directory in dirs:
    try:
        ftp.mkd(directory)
    except ftplib.error_perm as exc:
        if "exists" not in str(exc).lower():
            print("mkdir warning:", directory, exc)

for local in files:
    remote = local.relative_to(source).as_posix()
    size = local.stat().st_size
    try:
        try:
            if ftp.size(remote) == size:
                done += 1
                continue
        except Exception:
            pass
        with local.open("rb") as handle:
            ftp.storbinary(f"STOR {remote}", handle)
        done += 1
    except Exception as exc:
        failed.append((remote, str(exc)))
        print("FAILED", remote, exc)

try:
    ftp.quit()
except Exception:
    pass

print(f"Uploaded {done} of {len(files)} files; {len(failed)} failed")
if failed:
    for remote, error in failed:
        print("  ", remote, error)
    sys.exit(1)
