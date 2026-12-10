"""Mirror the latest stable Dastkhat release into Pages as inert assets."""
import json
from pathlib import Path
import re
import struct
from urllib.request import Request, urlopen

REPO = "dastyar-io/dastkhat-font"
API = f"https://api.github.com/repos/{REPO}"
FONT_DIR = Path(__file__).resolve().parents[1] / "site" / "fonts"
FILES = {
    "Dastkhat-Variable.woff2": "Webfonts/fonts/Dastkhat-Variable.woff2",
    "OFL.txt": "OFL.txt",
    "THIRD-PARTY-NOTICES.txt": "License/THIRD-PARTY-NOTICES.txt",
}


def download(url, limit):
    request = Request(url, headers={"User-Agent": "ParsiTools-Dastkhat-mirror"})
    with urlopen(request, timeout=30) as response:
        payload = response.read(limit + 1)
    if not payload or len(payload) > limit:
        raise ValueError(f"Unexpected download size: {url}")
    return payload


def main():
    release = json.loads(download(f"{API}/releases/latest", 100_000))
    tag = release["tag_name"]
    if not re.fullmatch(r"v\d+(?:\.\d+)+", tag) or release["draft"] or release["prerelease"]:
        raise ValueError("Expected a stable versioned Dastkhat release")
    commit = json.loads(download(f"{API}/commits/{tag}", 2_000_000))["sha"]
    if not re.fullmatch(r"[a-f0-9]{40}", commit):
        raise ValueError("Unexpected upstream commit")

    source = f"https://raw.githubusercontent.com/{REPO}/{commit}"
    payloads = {name: download(f"{source}/{path}", 1_000_000) for name, path in FILES.items()}
    font = payloads["Dastkhat-Variable.woff2"]
    if len(font) < 48 or font[:4] != b"wOF2" or struct.unpack_from(">I", font, 8)[0] != len(font):
        raise ValueError("Invalid WOFF2 header")
    if b"SIL OPEN FONT LICENSE" not in payloads["OFL.txt"].upper():
        raise ValueError("Missing SIL Open Font License")

    FONT_DIR.mkdir(parents=True, exist_ok=True)
    for name, payload in payloads.items():
        (FONT_DIR / name).write_bytes(payload)
    provenance = {"version": tag, "commit": commit, "release": f"https://github.com/{REPO}/releases/tag/{tag}"}
    (FONT_DIR / "dastkhat.json").write_text(json.dumps(provenance, indent=2) + "\n", encoding="utf-8")
    print(f"Dastkhat {tag} ({commit})")


if __name__ == "__main__":
    main()
