# Tailscale for fnOS (Native Tailscale Client for Feiniu / 飞牛 NAS)

<img src="packaging/ICON_256.PNG" alt="Tailscale for fnOS application icon" width="80" />
 
[![Release](https://img.shields.io/github/v/release/Steven-ZYC/Tailscale-for-fnOS?include_prereleases&label=release)](https://github.com/Steven-ZYC/Tailscale-for-fnOS/releases)
[![Downloads](https://img.shields.io/github/downloads/Steven-ZYC/Tailscale-for-fnOS/total?label=downloads)](https://github.com/Steven-ZYC/Tailscale-for-fnOS/releases)
[![License](https://img.shields.io/github/license/Steven-ZYC/Tailscale-for-fnOS)](LICENSE)
![Platform](https://img.shields.io/badge/fnOS-x86--64%20%7C%20ARM64-blue)
[![Stars](https://img.shields.io/github/stars/Steven-ZYC/Tailscale-for-fnOS?style=social)](https://github.com/Steven-ZYC/Tailscale-for-fnOS)
 
[简体中文](README.md) | [繁體中文](README_zh_hant.md) | **English**
 
**Tailscale for fnOS is a community-built, native Tailscale client for fnOS (Feiniu / 飞牛 NAS).**
It installs as an `.fpk` package through the fnOS App Center, runs the official Tailscale binaries directly on the NAS with **no Docker and no SSH setup**, and adds a multilingual web UI for sign-in, device management, Exit Node and update checks. It supports x86-64 and ARM64.
 
[⬇ Download latest FPK](https://github.com/Steven-ZYC/Tailscale-for-fnOS/releases/latest) · [Quick install](#quick-install) · [FAQ](#faq) · [Report an issue](https://github.com/Steven-ZYC/Tailscale-for-fnOS/issues)

> [!IMPORTANT]
>  - Make sure **no other Tailscale installation is running** on the system.
>  - If another `tailscaled` process or a `tailscale0` interface exists, this application will refuse to start to avoid conflicts.

![English network overview](assets/screenshots/overview-en.png)
 
> **Note:** This is an independent community project and is not affiliated with Tailscale Inc. or fnOS. The current public build is still a **test build**; please read the [limits](#update-rules-and-limits) before using it. Make sure no other Tailscale instance is running on the NAS before you install.
 
---
 
## Contents
 
- [Why use this version](#why-use-this-version)
- [Features](#features)
- [How it differs from other ways to run Tailscale on fnOS](#how-it-differs-from-other-ways-to-run-tailscale-on-fnos)
- [Quick install](#quick-install)
- [Use your fnOS NAS as an Exit Node](#use-your-fnos-nas-as-an-exit-node)
- [Update rules and limits](#update-rules-and-limits)
- [FAQ](#faq)
- [Feedback and testing](#feedback-and-testing)
- [Developer notes](#developer-notes)
- [License and third-party resources](#license-and-third-party-resources)
---
 
## Why use this version
 
- **Native FPK install:** install from the fnOS App Center; no Docker dependency.
- **Standalone admin UI** for signing in, connecting, viewing devices, and changing settings. Use the language picker at the top of the page or under **Settings → Display** to switch among English, Traditional Chinese, and Simplified Chinese. Your browser remembers your choice.
- **Official Tailscale binaries:** the app does not reimplement Tailscale; it only calls the Tailscale CLI.
- **Everyday connection management:** network overview, device search and filtering, DERP latency checks.
- **Update tracking that never auto-installs:** you are notified of new releases and decide when to upgrade.
## Features
 
| Feature | Details |
|---|---|
| Native operation | Runs directly on the fnOS NAS, no Docker |
| Sign-in and connection | Browser authorization or Auth Key |
| Multilingual UI | Overview, Devices, Settings |
| Device search and filtering | Find devices in your tailnet quickly |
| DERP latency checks | See latency to Tailscale relay servers |
| Exit Node toggle | Enable in Settings, with status checks and rollback on failure |
| Font and zoom preferences | Adjust the UI to your screen |
| Release checks | Detects new versions on GitHub Releases and notifies you |
| Override upgrade | Install a newer FPK over the old one; node identity is kept |
| Architectures | x86-64 and ARM64 (no 32-bit ARM) |
 
### Screenshots

The Traditional Chinese device list shows connected macOS, iOS, Windows, Debian, and Ubuntu devices, plus an offline Android device.

![Traditional Chinese device list showing macOS, iOS, Windows, Debian, Ubuntu, and Android](assets/screenshots/devices-zh-hant.png)

Change the interface language under **Settings → Display → Language**.

![Language picker in the Traditional Chinese Display settings](assets/screenshots/language-settings-zh-hant.png)

![English exit node settings and diagnostics](assets/screenshots/exit-node-en.png)

<sub>GitHub Actions captures the actual web interface using simulated Tailnet data.</sub>
 
## How it differs from other ways to run Tailscale on fnOS
 
| | This project (FPK) | Docker container | Manual install over SSH |
|---|---|---|---|
| Needs Docker | No | Yes | No |
| Install method | Manual FPK install in App Center | Image / Compose | Shell commands over SSH |
| Web UI | Yes (multilingual) | No (CLI or Tailscale Admin Console) | No |
| Exit Node | Toggle in Settings, with status check and rollback | Extra network setup needed | Manual commands |
| Updates | Detects and notifies; manual override install | Update the image | Manual |
 
> A Docker setup suits cases where only a few containers need to join the tailnet. If you want the NAS itself on the tailnet, or want it to act as an Exit Node, a native install is more direct.
 
## Quick install
 
### 1. Download the package
 
Go to [Releases](https://github.com/Steven-ZYC/Tailscale-for-fnOS/releases) and download the FPK for your CPU architecture:
 
- Intel / AMD → `*_x86.fpk`
- ARM64 → `*_arm.fpk`
> There is no 32-bit ARM build. Verify the download against the `SHA256SUMS` file on the same page.
 
### 2. Install manually in the App Center
 
Sign in to fnOS as an **administrator**, open the App Center, choose manual install, upload the FPK, then open the app.
 
Before installing, make sure:
 
- `/dev/net/tun` exists on the system;
- no other Tailscale is running on the NAS (Docker image, manual SSH install, etc.), because it will conflict.
### 3. Sign in and verify
 
Sign in inside the app using **browser authorization** or an **Auth Key**. Confirm the NAS appears in your tailnet's device list, then connect to it from another device on the same tailnet.
 
## Use your fnOS NAS as an Exit Node
 
1. Turn on **Exit Node** in the app's Settings page. The app checks status and rolls back if enabling fails.
2. Open the [Tailscale Admin Console](https://login.tailscale.com/admin/machines) and **approve** the NAS as an exit node. This step is manual.
3. On the device that should route its traffic through the NAS, **select** the NAS as its exit node. This step is also manual.
## Update rules and limits
 
- Upgrade by downloading the new FPK from [GitHub Releases](https://github.com/Steven-ZYC/Tailscale-for-fnOS/releases) and installing it over the old one in the App Center. Node identity is kept.
- **Do not** use the Admin Console's remote-update feature for the Tailscale inside this app.
- **Downgrades are not supported.**
- The `tailscaled` daemon runs as root. Only download packages from this repository's Releases and verify SHA256.
- The current public build is a test build.
## FAQ
 
### How do I install Tailscale on fnOS (Feiniu NAS)?
Download the FPK that matches your CPU (`_x86.fpk` or `_arm.fpk`) from Releases, install it manually in the fnOS App Center as an administrator, open the app, and sign in with browser authorization or an Auth Key. No Docker is needed.
 
### Can I run Tailscale on fnOS without Docker?
Yes. This project packages the official `tailscaled` as an FPK that runs natively on the NAS.
 
### Can I use my fnOS NAS for remote access without a public IP or port forwarding?
Yes. Once signed in, the NAS joins your tailnet and any device running Tailscale on that tailnet can reach it, with no public IP or port mapping required.
 
### Does it support ARM fnOS devices?
It supports ARM64 and x86-64. 32-bit ARM is not supported.
 
### How do I use my fnOS NAS as a Tailscale Exit Node?
Enable Exit Node in the app's Settings, approve the node in the Tailscale Admin Console, then select it on the client device. The app checks status and rolls back on failure.
 
### How do I update it?
Download the new FPK from Releases and install it over the old one. Node identity is kept. Do not use the Admin Console's remote update, and note that downgrades are not supported.
 
### It conflicts or will not start. What should I check?
Make sure no other Tailscale instance is running (for example a Docker or manual install) and that `/dev/net/tun` exists. If it still fails, [open an issue](https://github.com/Steven-ZYC/Tailscale-for-fnOS/issues) with redacted logs.
 
### Is this official? Is it safe?
No, it is an independent community project, not affiliated with Tailscale Inc. or fnOS. It uses the official Tailscale binaries and calls them through the CLI only. Verify downloads with `SHA256SUMS`, and report security issues through [SECURITY.md](SECURITY.md).
 
## Feedback and testing
 
- Report problems in [GitHub Issues](https://github.com/Steven-ZYC/Tailscale-for-fnOS/issues). **Redact logs** first (remove Auth Keys, IPs and device names). Please include your fnOS version, CPU architecture and app version.
- Testers are welcome to follow the repository's VM acceptance checklist. <!-- TODO: link the acceptance checklist file here -->
- Do not report security vulnerabilities in public issues; follow [SECURITY.md](SECURITY.md).
## Developer notes
 
- **Versioning:** `v<Tailscale version>-fnos.<community version>`, for example `v1.xx.x-fnos.1`.
- **Implementation boundary:** the app calls the Tailscale CLI only and does not import Tailscale's internal Go packages.
- **Testing:** smoke tests run in a virtual machine.
- **Upstream tracking:** GitHub Actions automatically tracks new upstream Tailscale releases.
- **Security:** `tailscaled` runs as root. Never leak Auth Keys or node keys in logs, screenshots or issues.
<!-- TODO: add build/package commands and a directory overview here to help contributors. -->
 
## License and third-party resources
 
- Original code in this project is licensed under [Apache-2.0](LICENSE).
- The bundled upstream Tailscale binaries are licensed under BSD-3-Clause.
- Tailscale is a trademark of Tailscale Inc.; Feiniu and fnOS belong to their respective owners. This project is not affiliated with either.
Official references:
 
- [Tailscale documentation](https://tailscale.com/kb)
- [Tailscale CLI](https://tailscale.com/kb/1080/cli)
- [Tailscale Exit Nodes](https://tailscale.com/kb/1103/exit-nodes)
- [Tailscale auth keys](https://tailscale.com/kb/1085/auth-keys)
---
 
<sub>Keywords: Tailscale for fnOS, fnOS Tailscale, Feiniu NAS Tailscale, 飞牛 NAS Tailscale, Tailscale FPK, Tailscale without Docker, Tailscale Exit Node NAS, Tailscale ARM64 NAS</sub>
 
Maintainer: Steven Zhang Yancheng · If this project helps you, a ⭐ Star is appreciated.
