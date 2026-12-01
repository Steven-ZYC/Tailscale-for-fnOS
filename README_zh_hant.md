# Tailscale for fnOS（飛牛 OS 的 Tailscale 用戶端）

<p align="center">
  <img src="packaging/ICON_256.PNG" width="96" alt="Tailscale for fnOS 圖示">
</p>

[![Release](https://img.shields.io/github/v/release/Steven-ZYC/Tailscale-for-fnOS?include_prereleases&label=release)](https://github.com/Steven-ZYC/Tailscale-for-fnOS/releases)
[![Downloads](https://img.shields.io/github/downloads/Steven-ZYC/Tailscale-for-fnOS/total?label=downloads)](https://github.com/Steven-ZYC/Tailscale-for-fnOS/releases)
[![License](https://img.shields.io/github/license/Steven-ZYC/Tailscale-for-fnOS)](LICENSE)
![Platform](https://img.shields.io/badge/fnOS-x86--64%20%7C%20ARM64-blue)
[![Stars](https://img.shields.io/github/stars/Steven-ZYC/Tailscale-for-fnOS?style=social)](https://github.com/Steven-ZYC/Tailscale-for-fnOS)

[简体中文](README.md) | **繁體中文** | [English](README_EN.md)

**Tailscale for fnOS 是社群為飛牛 OS（fnOS）打造的原生 Tailscale 用戶端。**
透過 fnOS 應用程式中心手動安裝 FPK 後，即可在 NAS 上直接執行官方 Tailscale 執行檔，**無須 Docker 或 SSH 指令**。多語言 Web 管理介面可用於登入、管理裝置、設定出口節點（Exit Node）及檢查更新。支援 x86-64 與 ARM64。

> [!IMPORTANT]
> 安裝前請確認 NAS 上沒有其他 Tailscale 執行個體。若偵測到其他 `tailscaled` 程序或 `tailscale0` 介面，應用程式會停止啟動以避免衝突。

[⬇ 下載最新 FPK](https://github.com/Steven-ZYC/Tailscale-for-fnOS/releases/latest) · [快速安裝](#快速安裝) · [常見問題](#常見問題) · [回報問題](https://github.com/Steven-ZYC/Tailscale-for-fnOS/issues)

![繁體中文網路總覽](assets/screenshots/overview-zh-hant.png)

> 本專案由社群獨立維護，與 Tailscale Inc. 及飛牛 fnOS 均無隸屬關係。目前公開版本仍處於**測試階段**，請先閱讀[更新規則與限制](#更新規則與限制)。

## 目錄

- [為什麼選擇這個版本](#為什麼選擇這個版本)
- [功能一覽](#功能一覽)
- [介面截圖](#介面截圖)
- [與其他方式的差異](#與其他方式的差異)
- [快速安裝](#快速安裝)
- [將飛牛 NAS 設為出口節點](#將飛牛-nas-設為出口節點)
- [更新規則與限制](#更新規則與限制)
- [常見問題](#常見問題)
- [意見回饋與測試](#意見回饋與測試)
- [開發者說明](#開發者說明)
- [授權條款與第三方資源](#授權條款與第三方資源)

## 為什麼選擇這個版本

- **原生 FPK 安裝**，可在 fnOS 應用程式中心手動安裝，無須 Docker。
- **獨立管理介面**，可登入、連線、查看裝置及管理設定。支援簡體中文、繁體中文及英文，可在頁面頂端或「設定 → 顯示」切換，所選語言會儲存在目前的瀏覽器。
- **官方 Tailscale 執行檔**，透過 Tailscale CLI 執行操作。
- **日常連線管理**，可查看網路總覽、搜尋及篩選裝置，以及檢測 DERP 延遲。
- **手動更新**，找到新版本時顯示提示，由你決定何時安裝。

## 功能一覽

| 功能 | 說明 |
|---|---|
| 原生執行 | 直接在飛牛 NAS 上執行，無須 Docker |
| 登入與連線 | 支援瀏覽器授權或 Auth Key |
| 多語言管理介面 | 總覽、網路裝置與設定 |
| 裝置搜尋與篩選 | 在 Tailnet 裝置清單中快速查找 |
| DERP 延遲檢測 | 查看連線至 DERP 中繼站的延遲 |
| 出口節點開關 | 在設定中啟用，並檢查狀態，失敗時還原 |
| 字型與縮放偏好 | 依螢幕調整介面顯示 |
| 新版本檢查 | 檢查 GitHub Releases 並顯示更新提示 |
| 覆蓋升級 | 手動安裝新版 FPK，保留節點身分 |
| 架構支援 | x86-64、ARM64 |

### 介面截圖

裝置清單顯示已連線的 macOS、iOS、Windows、Debian 和 Ubuntu 裝置，以及一台離線的 Android 裝置。

![繁體中文裝置清單，顯示 macOS、iOS、Windows、Debian、Ubuntu 和 Android](assets/screenshots/devices-zh-hant.png)

在「設定 → 顯示 → 語言」切換介面語言。

![繁體中文顯示設定中的語言選單](assets/screenshots/language-settings-zh-hant.png)

![繁體中文出口節點設定與連線檢查](assets/screenshots/exit-node-zh-hant.png)

<sub>截圖由 GitHub Actions 渲染實際介面，使用模擬 Tailnet 資料。</sub>

## 與其他方式的差異

| | 本專案（FPK） | Docker 容器 | SSH 手動安裝 |
|---|---|---|---|
| 是否需要 Docker | 否 | 是 | 否 |
| 安裝方式 | 在應用程式中心手動安裝 FPK | 容器映像檔或 Compose | 透過 SSH 執行指令 |
| 圖形介面 | 多語言 Web 管理介面 | 使用指令或 Tailscale 管理主控台 | 使用指令 |
| 出口節點 | 在設定中切換，含狀態檢查與失敗還原 | 需要額外設定網路 | 手動執行指令設定 |
| 更新方式 | 檢查並提示，手動覆蓋安裝 | 更新容器映像檔 | 手動更新 |

若只需讓個別容器加入 Tailnet，可使用 Docker。若要讓 NAS 本機直接加入 Tailnet 並提供出口節點，可使用原生 FPK。

## 快速安裝

### 1. 下載安裝套件

依 CPU 架構下載對應的 FPK。[GitHub Releases](https://github.com/Steven-ZYC/Tailscale-for-fnOS/releases)

- Intel 或 AMD（x86-64）→ `*_x86.fpk`
- ARM64 → `*_arm.fpk`

目前提供兩種 64 位元版本。請使用發佈頁上的 `SHA256SUMS` 驗證下載檔案。

### 2. 在應用程式中心手動安裝

以**管理員**身分登入飛牛 fnOS。開啟應用程式中心，選擇手動安裝並上傳 FPK。安裝完成後，開啟應用程式。

安裝前確認系統有 `/dev/net/tun`，並停止 NAS 上透過 Docker 或 SSH 等其他方式安裝的 Tailscale。

### 3. 登入並驗證

在應用程式內透過**瀏覽器授權**或 **Auth Key** 登入。確認 NAS 出現在 Tailnet 裝置清單後，使用另一台已加入 Tailnet 的手機或電腦連線至 NAS。

## 將飛牛 NAS 設為出口節點

1. 在應用程式的**設定**頁啟用「用作出口節點」。應用程式會檢查狀態，失敗時還原設定。
2. 開啟 NAS 的路由設定，手動**核准**這台 NAS 作為出口節點。[Tailscale 管理主控台](https://login.tailscale.com/admin/machines)
3. 在要透過 NAS 上網的裝置上，手動選擇這台 NAS 作為出口節點。

## 更新規則與限制

- 下載新版 FPK，在應用程式中心手動覆蓋安裝，原有節點身分會保留。[GitHub Releases](https://github.com/Steven-ZYC/Tailscale-for-fnOS/releases)
- 應用程式透過 FPK 升級。請勿使用 Tailscale 管理主控台的遠端更新功能。
- **不支援降級。**
- `tailscaled` 以 root 權限執行。請從本專案的 GitHub Releases 下載 FPK，並驗證 SHA256。
- 目前公開版本為測試版。

## 常見問題

### 如何在飛牛 NAS 上安裝 Tailscale？

依 CPU 架構下載 x86-64 或 ARM64 的 FPK，以管理員身分在應用程式中心手動安裝，再透過瀏覽器授權或 Auth Key 登入。

### 可以不使用 Docker 嗎？

可以。原生 FPK 會在 NAS 上直接執行官方 `tailscaled`。

### 沒有公網 IP 或連接埠轉送，仍可遠端存取嗎？

可以。讓 NAS 和手機或電腦加入同一個 Tailnet，即可透過 Tailscale 遠端存取。

### 支援哪些 CPU 架構？

支援 ARM64 與 x86-64。

### 如何把飛牛 NAS 當成 Tailscale 出口節點？

在應用程式設定開啟出口節點，在 Tailscale 管理主控台核准，再從用戶端選擇這台 NAS。

### 如何更新？

從 GitHub Releases 下載新版 FPK 並手動覆蓋安裝。請依照[更新規則與限制](#更新規則與限制)操作。

### 提示衝突或無法啟動時怎麼辦？

確認系統存在 `/dev/net/tun`，並確認其他 Tailscale 執行個體已停止。若問題持續，請附上移除敏感資訊後的日誌。[GitHub Issues](https://github.com/Steven-ZYC/Tailscale-for-fnOS/issues)

### 這是官方版本嗎？如何確認下載的套件？

本專案由社群獨立維護，使用官方 Tailscale 執行檔，並透過 CLI 操作。下載後請用 `SHA256SUMS` 驗證套件。若發現安全問題，請依安全政策回報。[安全政策](SECURITY.md)

## 意見回饋與測試

- 回報問題時，請附上 fnOS 版本、CPU 架構和應用程式版本，並從日誌移除 Auth Key、IP 位址、裝置名稱等敏感資訊。[GitHub Issues](https://github.com/Steven-ZYC/Tailscale-for-fnOS/issues)
- 歡迎依照驗收清單協助測試。[虛擬機測試指南](docs/VM_TESTING.md)
- 安全漏洞請透過安全政策中的管道私下回報。[安全政策](SECURITY.md)

## 開發者說明

- 版本格式為 `v<Tailscale 版本>-fnos.<社群版本>`，例如 `v1.xx.x-fnos.1`。
- 管理程式透過 Tailscale CLI 呼叫官方用戶端。
- 使用虛擬機進行冒煙測試，並透過 GitHub Actions 追蹤上游版本。
- `tailscaled` 以 root 權限執行。請將 Auth Key 和節點金鑰排除在日誌、截圖與公開討論之外。

## 授權條款與第三方資源

- 本專案原創程式碼採用 Apache-2.0 授權。[授權條款](LICENSE)
- 隨套件分發的上游 Tailscale 執行檔採用 BSD-3-Clause 授權。[Tailscale 授權條款](packaging/LICENSES/Tailscale-BSD-3-Clause.txt)
- Tailscale 商標歸 Tailscale Inc. 所有。飛牛與 fnOS 商標歸各自權利人所有。

相關文件

- [Tailscale 文件](https://tailscale.com/kb)
- [Tailscale CLI](https://tailscale.com/kb/1080/cli)
- [Tailscale 出口節點](https://tailscale.com/kb/1103/exit-nodes)
- [Tailscale Auth Key](https://tailscale.com/kb/1085/auth-keys)

維護者 Steven Zhang Yancheng
