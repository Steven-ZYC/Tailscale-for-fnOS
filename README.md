# Tailscale for fnOS(飞牛OS Tailscale 客户端)

<p align="center">
  <img src="packaging/ICON_256.PNG" width="96" alt="Tailscale for fnOS 图标">
</p>
 
[![Release](https://img.shields.io/github/v/release/Steven-ZYC/Tailscale-for-fnOS?include_prereleases&label=release)](https://github.com/Steven-ZYC/Tailscale-for-fnOS/releases)
[![Downloads](https://img.shields.io/github/downloads/Steven-ZYC/Tailscale-for-fnOS/total?label=downloads)](https://github.com/Steven-ZYC/Tailscale-for-fnOS/releases)
[![License](https://img.shields.io/github/license/Steven-ZYC/Tailscale-for-fnOS)](LICENSE)
![Platform](https://img.shields.io/badge/fnOS-x86--64%20%7C%20ARM64-blue)
[![Stars](https://img.shields.io/github/stars/Steven-ZYC/Tailscale-for-fnOS?style=social)](https://github.com/Steven-ZYC/Tailscale-for-fnOS)
 
**简体中文** | [繁體中文](README_zh_hant.md) | [English](README_EN.md)
 
**Tailscale for fnOS 是面向飞牛OS(fnOS)的社区版原生 Tailscale 客户端。**
以 FPK 安装包形式在应用中心手动安装，直接在 NAS 上运行官方 Tailscale 二进制，**无需 Docker、无需 SSH 敲命令**，并提供独立的多语言 Web 管理界面，用于登录、设备管理、出口节点(Exit Node)和更新检查。支持 x86-64 与 ARM64。

> [!IMPORTANT]
>  - 为避免冲突，请确保系统**没有另一套 Tailscale 正在运行**。
>  - 若存在其他 `tailscaled` 进程或 `tailscale0` 接口，本应用会为避免冲突而拒绝启动。

[⬇ 下载最新 FPK](https://github.com/Steven-ZYC/Tailscale-for-fnOS/releases/latest) · [快速安装](#快速安装) · [常见问题](#常见问题-faq) · [反馈问题](https://github.com/Steven-ZYC/Tailscale-for-fnOS/issues)
 
![网络总览](assets/screenshots/overview.png)
 
> **说明**:本项目是独立的社区项目,与 Tailscale Inc. 及飞牛 fnOS 官方均无隶属关系。当前公开版本仍处于**测试版**阶段,请在了解限制后使用(见[更新与限制](#更新规则与限制))。安装前请确认 NAS 上没有其他正在运行的 Tailscale 实例。
 
---
 
## 目录
 
- [为什么选择这个版本](#为什么选择这个版本)
- [功能一览](#功能一览)
- [与其他方式的区别](#与其他在飞牛-nas-上运行-tailscale-的方式有何不同)
- [快速安装](#快速安装)
- [把飞牛 NAS 设为出口节点](#把飞牛-nas-设为出口节点exit-node)
- [更新规则与限制](#更新规则与限制)
- [常见问题 (FAQ)](#常见问题-faq)
- [反馈与测试](#反馈与测试)
- [开发者说明](#开发者说明)
- [许可证与第三方资源](#许可证与第三方资源)
---
 
## 为什么选择这个版本
 
- **原生 FPK 安装**:在飞牛应用中心手动安装即可,不依赖 Docker,不占用容器环境。
- **独立管理界面**：在网页中登录、连接、查看设备和管理设置。界面支持简体中文、繁体中文和英文，可在页面顶部或「设置 → 显示」中切换，选择会保存在当前浏览器。
- **使用官方 Tailscale 二进制**:不修改、不重新实现 Tailscale 协议;应用只通过 CLI 调用 Tailscale。
- **日常连接管理**:查看网络总览、搜索与筛选设备、检测 DERP 延迟。
- **更新只提醒、不自动安装**:发现新版本会通知你,是否升级由你决定。
## 功能一览
 
| 功能 | 说明 |
|---|---|
| 原生运行 | 直接在飞牛 NAS 上运行,不使用 Docker |
| 登录与连接 | 支持浏览器授权登录或 Auth Key 登录 |
| 多语言管理界面 | 概览、设备、设置 |
| 设备搜索与筛选 | 在 tailnet 设备列表中快速查找 |
| DERP 延迟检测 | 查看到各 DERP 中继节点的延迟 |
| 出口节点开关 | 在设置中开启,带状态检查与失败回滚 |
| 字体与缩放偏好 | 按你的屏幕调整界面显示 |
| 新版本检查 | 检测 GitHub Releases 的新版本并提醒 |
| 覆盖升级 | 手动安装新 FPK 覆盖升级,保留节点身份 |
| 架构支持 | x86-64、ARM64(不支持 32 位 ARM) |
 
### 界面截图

繁体中文设备列表展示已连接的 macOS、iOS、Windows、Debian 和 Ubuntu 设备，也包含一台离线的 Android 设备。

![繁体中文设备列表，显示 macOS、iOS、Windows、Debian、Ubuntu 和 Android](assets/screenshots/devices-zh-hant.png)

在「设置 → 显示 → 语言」中切换界面语言。

![繁体中文显示设置中的语言菜单](assets/screenshots/language-settings-zh-hant.png)

![出口节点设置与状态检查](assets/screenshots/exit-node.png)

<sub>截图由 GitHub Actions 渲染实际界面，使用模拟 Tailnet 数据。</sub>
 
## 与其他在飞牛 NAS 上运行 Tailscale 的方式有何不同
 
| | 本项目(FPK) | Docker 容器 | SSH 手动安装 |
|---|---|---|---|
| 是否需要 Docker | 否 | 是 | 否 |
| 安装方式 | 应用中心手动安装 FPK | 镜像 / Compose | SSH 执行命令 |
| 图形界面 | 有，多语言 Web UI | 无(命令行或 Tailscale 管理后台) | 无 |
| 出口节点 | 设置中一键开关,带状态检查与回滚 | 需要额外网络配置 | 手动命令配置 |
| 更新方式 | 检测并提醒,手动覆盖升级 | 更新镜像 | 手动更新 |
 
> Docker 方式适合只需要让个别容器接入 tailnet 的场景;如果你希望 NAS 本机直接加入 tailnet、提供出口节点,原生安装更直接。
 
## 快速安装
 
### 1. 下载安装包
 
前往 [Releases](https://github.com/Steven-ZYC/Tailscale-for-fnOS/releases) 下载与你 CPU 架构匹配的 FPK:
 
- Intel / AMD 处理器 → `*_x86.fpk`
- ARM64 处理器 → `*_arm.fpk`
> 暂无 32 位 ARM 版本。建议使用同页的 `SHA256SUMS` 校验下载文件。
 
### 2. 在应用中心手动安装
 
以**管理员**身份登录飞牛 fnOS,打开应用中心,选择手动安装并上传 FPK,安装完成后打开应用。
 
安装前请确认:
 
- 系统存在 `/dev/net/tun`;
- NAS 上没有其他正在运行的 Tailscale(Docker 版、SSH 手动安装版等),否则会冲突。
### 3. 登录并验证
 
在应用内通过**浏览器授权**或 **Auth Key** 登录。登录后,确认这台 NAS 出现在你的 tailnet 设备列表中,再用另一台已加入 tailnet 的设备(手机、电脑)访问它,即可完成异地组网。
 
## 把飞牛 NAS 设为出口节点(Exit Node)
 
1. 在应用的**设置**页开启「出口节点」,应用会检查状态,失败时自动回滚。
2. 登录 [Tailscale 管理后台](https://login.tailscale.com/admin/machines),在这台 NAS 的路由设置中**批准**其作为出口节点(此步骤需手动完成)。
3. 在需要通过 NAS 上网的设备上,**手动选择**这台 NAS 作为出口节点(此步骤需手动完成)。
## 更新规则与限制
 
- 升级请到 [GitHub Releases](https://github.com/Steven-ZYC/Tailscale-for-fnOS/releases) 下载新版 FPK,在应用中心手动覆盖安装;节点身份会保留。
- **不要**使用 Tailscale 管理后台的「远程更新」功能升级本应用内的 Tailscale。
- **不支持降级**。
- `tailscaled` 守护进程以 root 权限运行,请只从本仓库 Releases 下载安装包并校验 SHA256。
- 当前公开版本为测试版。
## 常见问题 (FAQ)
 
### 飞牛 NAS 怎么安装 Tailscale?
下载与 CPU 架构对应的 FPK(`_x86.fpk` 或 `_arm.fpk`),以管理员身份在飞牛应用中心手动安装,打开应用后用浏览器授权或 Auth Key 登录即可,无需 Docker。
 
### 飞牛 fnOS 能不用 Docker 安装 Tailscale 吗?
可以。本项目以 FPK 形式直接在 NAS 上运行官方 `tailscaled`,不依赖 Docker。
 
### 飞牛 NAS 可以用 Tailscale 做异地组网 / 内网穿透吗?
可以。登录后 NAS 会出现在你的 tailnet 中,手机、电脑安装 Tailscale 客户端即可远程访问 NAS,不需要公网 IP,也不需要端口映射。
 
### 支持 ARM 版飞牛吗?
支持 ARM64 与 x86-64。不支持 32 位 ARM。
 
### 怎么把飞牛 NAS 当作 Tailscale 出口节点?
在应用设置里开启出口节点,然后到 Tailscale 管理后台批准,并在客户端设备上选择这台 NAS。应用会检查状态,失败时回滚。
 
### 怎么更新?
从 Releases 下载新版 FPK 手动覆盖安装,节点身份保留。不要使用管理后台的远程更新功能;不支持降级。
 
### 提示冲突或无法启动怎么办?
先确认没有其他 Tailscale 实例在运行(例如 Docker 版或手动安装版),并确认系统存在 `/dev/net/tun`。仍无法解决请[提交 Issue](https://github.com/Steven-ZYC/Tailscale-for-fnOS/issues)并附上已脱敏的日志。
 
### 这是官方版本吗?安全吗?
不是。这是独立社区项目,与 Tailscale Inc. 及飞牛 fnOS 无隶属关系。它使用官方 Tailscale 二进制,并只通过 CLI 调用。请用 `SHA256SUMS` 校验下载文件,安全问题请按 [SECURITY.md](SECURITY.md) 反馈。
 
## 反馈与测试
 
- 使用中遇到问题,请在 [GitHub Issues](https://github.com/Steven-ZYC/Tailscale-for-fnOS/issues) 反馈,并**务必对日志脱敏**(去除 Auth Key、IP、设备名等敏感信息)。建议同时写明飞牛 fnOS 版本、CPU 架构和应用版本。
- 欢迎参与测试:可按仓库中的虚拟机验收清单进行验证。<!-- TODO: 在此补上验收清单的文件链接 -->
- 安全漏洞请勿公开提 Issue,请按 [SECURITY.md](SECURITY.md) 私下报告。
## 开发者说明
 
- **版本号规则**:`v<Tailscale 版本>-fnos.<社区版本>`,例如 `v1.xx.x-fnos.1`。
- **实现边界**:仅通过 Tailscale CLI 调用,不引用 Tailscale 内部 Go 包。
- **测试**:使用虚拟机进行冒烟测试。
- **上游跟踪**:通过 GitHub Actions 自动跟踪 Tailscale 上游新版本。
- **安全注意**:`tailscaled` 以 root 运行;请勿在日志、截图或 Issue 中泄露 Auth Key 与节点密钥。
<!-- TODO: 如有构建/打包命令、目录结构说明,在此补充,便于贡献者上手。 -->
 
## 许可证与第三方资源
 
- 本项目原创代码采用 [Apache-2.0](LICENSE) 许可证。
- 随包分发的上游 Tailscale 二进制采用 BSD-3-Clause 许可证。
- Tailscale 是 Tailscale Inc. 的商标;飞牛、fnOS 归其各自权利人所有。本项目与二者均无隶属关系。
官方参考:
 
- [Tailscale 文档](https://tailscale.com/kb)
- [Tailscale CLI](https://tailscale.com/kb/1080/cli)
- [Tailscale 出口节点](https://tailscale.com/kb/1103/exit-nodes)
- [Tailscale Auth Key](https://tailscale.com/kb/1085/auth-keys)
---
 
<sub>关键词:飞牛 NAS Tailscale、fnOS Tailscale、飞牛 fnOS 异地组网、飞牛 内网穿透、Tailscale FPK、Tailscale 免 Docker、Tailscale 出口节点 Exit Node、Tailscale ARM64</sub>
 
维护者:Steven Zhang Yancheng · 如果这个项目对你有帮助,欢迎点一个 ⭐ Star。
