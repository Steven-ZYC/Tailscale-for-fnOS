#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
# shellcheck source=common.sh
source "${SCRIPT_DIR}/common.sh"

load_lock
output_file="${1:-${PROJECT_ROOT}/dist/RELEASE_NOTES.md}"
package_version="${TAILSCALE_VERSION}-fnos.${FNOS_PACKAGE_REVISION}"

cat > "$output_file" <<EOF
# Tailscale for fnOS ${package_version}

- **三语界面**支持简体中文、繁体中文和英文，可在页面顶部或「设置 → 显示 → 语言」切换。
- **出口节点提示**在操作期间切换语言后，失败提示会使用当前语言，并说明回滚结果。
- **三语文档**新增繁体中文 README，并配有 GitHub Actions 渲染的界面截图。

> [!IMPORTANT]
> - 为避免冲突，请确保系统**没有另一套 Tailscale 正在运行**。
> - 若存在其他 \`tailscaled\` 进程或 \`tailscale0\` 接口，本应用会为避免冲突而拒绝启动。
> - **通过 Tailscale 远程升级时：** 升级会重启 Tailscale 服务。如果你正通过 Tailscale 连接飞牛后台，页面可能暂时断开或提示连接错误，这是升级期间的正常情况。稍等网络恢复后，刷新页面即可。

fnOS 只支持升级，请安装更高版本的 FPK。

内置官方 Tailscale ${TAILSCALE_VERSION}，提供 x86-64（x86）与 ARM64（arm）安装包。可用 \`SHA256SUMS\` 校验下载，构建信息见 \`provenance.json\`。

社区测试构建，与 Tailscale Inc. 或飞牛 fnOS 官方无隶属或背书关系。Tailscale 是 Tailscale Inc. 的注册商标。
EOF
