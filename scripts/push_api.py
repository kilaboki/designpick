# -*- coding: utf-8 -*-
"""Push current HEAD tree to GitHub via git data API (bypasses blocked github.com
git channel; api.github.com reachable through --resolve real IP).
Usage: E:/Python313/python.exe -I scripts/push_api.py <branch>
"""
import subprocess, json, sys, os, base64, io

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
IP = "20.205.243.168"
OWNER, REPO = "kilaboki", "designpick"

def token():
    p = subprocess.run(["git", "credential", "fill"], input=b"protocol=https\nhost=github.com\n\n",
                       capture_output=True, cwd=ROOT)
    for line in p.stdout.decode().splitlines():
        if line.startswith("password="):
            return line[9:]
    raise SystemExit("no github credential")

TOK = token()

def api(method, path, payload=None):
    args = ["curl", "-s", "--resolve", f"api.github.com:443:{IP}", "-m", "60",
            "-X", method, f"https://api.github.com{path}",
            "-H", f"Authorization: Bearer {TOK}",
            "-H", "Accept: application/vnd.github+json"]
    tmp = None
    if payload is not None:
        tmp = os.path.join(ROOT, "work", "_payload.json")
        io.open(tmp, "w", encoding="utf-8").write(json.dumps(payload))
        args += ["-d", "@" + tmp]
    r = subprocess.run(args, capture_output=True, cwd=ROOT)
    try:
        return json.loads(r.stdout.decode("utf-8"))
    except Exception:
        raise SystemExit(f"bad response {method} {path}: {r.stdout[:300]} {r.stderr[:200]}")

def main():
    branch = sys.argv[1] if len(sys.argv) > 1 else "dev-for-ai"
    files = subprocess.run(["git", "ls-files"], capture_output=True, cwd=ROOT, text=True).stdout.splitlines()
    print(f"pushing {len(files)} files to {branch}")
    tree = []
    for i, f in enumerate(files, 1):
        data = io.open(os.path.join(ROOT, f), "rb").read()
        b = api("POST", f"/repos/{OWNER}/{REPO}/git/blobs", {"content": base64.b64encode(data).decode(), "encoding": "base64"})
        if "sha" not in b:
            raise SystemExit(f"blob fail {f}: {b}")
        tree.append({"path": f, "mode": "100644", "type": "blob", "sha": b["sha"]})
        if i % 10 == 0 or i == len(files):
            print(f"  blobs {i}/{len(files)}")
    # existing ref?
    ref = api("GET", f"/repos/{OWNER}/{REPO}/git/ref/heads/{branch}")
    parents = [ref["object"]["sha"]] if "object" in ref else []
    t = api("POST", f"/repos/{OWNER}/{REPO}/git/trees", {"tree": tree})
    if "sha" not in t:
        raise SystemExit(f"tree fail: {t}")
    c = api("POST", f"/repos/{OWNER}/{REPO}/git/commits", {
        "message": f"sync {branch} @ " + subprocess.run(["git", "rev-parse", "--short", "HEAD"], capture_output=True, cwd=ROOT, text=True).stdout.strip(),
        "tree": t["sha"], "parents": parents,
        "author": {"name": "kilaboki", "email": "kilaboki@users.noreply.github.com",
                   "date": subprocess.run(["git", "log", "-1", "--format=%aI"], capture_output=True, cwd=ROOT, text=True).stdout.strip()}})
    if "sha" not in c:
        raise SystemExit(f"commit fail: {c}")
    if parents:
        u = api("PATCH", f"/repos/{OWNER}/{REPO}/git/refs/heads/{branch}", {"sha": c["sha"], "force": False})
        ok = "object" in u or "sha" in u
    else:
        u = api("POST", f"/repos/{OWNER}/{REPO}/git/refs", {"ref": f"refs/heads/{branch}", "sha": c["sha"]})
        ok = "object" in u
    print("ref ok" if ok else f"ref fail: {u}", "\nHEAD:", c["sha"])

if __name__ == "__main__":
    main()
