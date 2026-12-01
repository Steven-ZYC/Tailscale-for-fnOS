package manager

import (
	"context"
	"strings"
)

type locale uint8

const (
	localeSimplified locale = iota
	localeEnglish
	localeTraditional
)

type localeContextKey struct{}

func withLocale(ctx context.Context, language string) context.Context {
	switch strings.ToLower(language) {
	case "en":
		return context.WithValue(ctx, localeContextKey{}, localeEnglish)
	case "zh-hant":
		return context.WithValue(ctx, localeContextKey{}, localeTraditional)
	default:
		return ctx
	}
}

type uiText [3]string

func localize(ctx context.Context, text uiText) string {
	language, _ := ctx.Value(localeContextKey{}).(locale)
	return text[language]
}

var (
	msgStatusParse = uiText{
		"无法解析 Tailscale 状态：%w",
		"Could not parse Tailscale status: %w",
		"無法解析 Tailscale 狀態：%w",
	}
	msgInvalidAuthKey = uiText{
		"请输入有效的 Tailscale Auth Key（以 tskey-auth- 开头）",
		"Enter a valid Tailscale Auth Key starting with tskey-auth-.",
		"請輸入以 tskey-auth- 開頭的有效 Tailscale Auth Key。",
	}
	msgCreateTempDirectory = uiText{
		"无法创建安全的临时目录",
		"Could not create a secure temporary directory.",
		"無法建立安全的暫存目錄。",
	}
	msgCreateKeyFile = uiText{
		"无法创建安全的密钥文件",
		"Could not create a secure key file.",
		"無法建立安全的金鑰檔案。",
	}
	msgWriteKeyFile = uiText{
		"无法写入安全的密钥文件",
		"Could not write to the secure key file.",
		"無法寫入安全的金鑰檔案。",
	}
	msgSaveKeyFile = uiText{
		"无法保存安全的密钥文件",
		"Could not save the secure key file.",
		"無法儲存安全的金鑰檔案。",
	}
	msgInvalidHostname = uiText{
		"设备名称需为 1–63 位英文字母、数字或连字符，且不能以连字符开头或结尾",
		"Use 1–63 ASCII letters, digits, or hyphens. Start and end with a letter or digit.",
		"請使用 1–63 個英文字母、數字或連字號，並以字母或數字開頭及結尾。",
	}
	msgMissingEnabled = uiText{
		"缺少 enabled 参数",
		"The enabled parameter is required.",
		"缺少 enabled 參數。",
	}
	msgJsonRequired = uiText{
		"操作请求必须使用 application/json",
		"This request must use application/json.",
		"操作請求必須使用 application/json。",
	}
	msgCrossSiteRejected = uiText{
		"已拒绝跨站操作请求",
		"Cross-site request rejected.",
		"已拒絕跨站操作請求。",
	}
	msgInvalidJSON = uiText{
		"请求内容无效",
		"Invalid request body.",
		"請求內容無效。",
	}
	msgNetcheckInvalid = uiText{
		"无法解析 Tailscale 网络检测结果",
		"Could not parse the Tailscale network check results.",
		"無法解析 Tailscale 網路檢測結果。",
	}
	msgUpdateRequestFailed = uiText{
		"无法创建版本检测请求",
		"Could not create the update check request.",
		"無法建立版本檢查請求。",
	}
	msgUpdateConnectionFailed = uiText{
		"无法连接 GitHub 检查新版本",
		"Could not reach GitHub to check for updates.",
		"無法連線至 GitHub 檢查更新。",
	}
	msgUpdateStatusFailed = uiText{
		"GitHub 返回 HTTP %d",
		"GitHub returned HTTP %d.",
		"GitHub 回傳 HTTP %d。",
	}
	msgUpdateReleaseInvalid = uiText{
		"无法解析 GitHub 版本信息",
		"Could not parse the GitHub release information.",
		"無法解析 GitHub 版本資訊。",
	}
	msgCommandFailed = uiText{
		"Tailscale 命令执行失败",
		"The Tailscale command failed.",
		"Tailscale 指令執行失敗。",
	}
	msgNetworkBusy = uiText{
		"另一项网络操作仍在进行，请稍后重试",
		"Another network operation is in progress. Try again shortly.",
		"另一項網路操作仍在進行，請稍後再試。",
	}
	msgInvalidForwardingJournal = uiText{
		"转发状态记录无效，请检查应用数据目录",
		"The forwarding state record is invalid. Check the app data directory.",
		"轉送狀態記錄無效，請檢查應用程式資料目錄。",
	}
	msgAdvertisementUnverified = uiText{
		"无法确认本机 Exit Node 广播状态",
		"Could not verify whether this exit node is advertising a route.",
		"無法確認本機出口節點的路由通告狀態。",
	}
	msgInvalidForwarding = uiText{
		"无效的 IP 转发状态 %q",
		"Invalid IP forwarding state %q.",
		"IP 轉送狀態 %q 無效。",
	}
	msgForwardingNotApplied = uiText{
		"内核未应用 IP 转发设置",
		"The kernel did not apply the IP forwarding setting.",
		"核心未套用 IP 轉送設定。",
	}
	msgNoIPv6Forwarding = uiText{
		"系统未提供 IPv6 转发，仅启用 IPv4 出口能力",
		"The system has no IPv6 forwarding support. Only IPv4 exit routing was enabled.",
		"系統未提供 IPv6 轉送，僅啟用 IPv4 出口路由。",
	}
	msgReadForwardingFailed = uiText{
		"无法读取 %s 转发：%w",
		"Could not read %s forwarding: %w",
		"無法讀取 %s 轉送：%w",
	}
	msgSaveJournalFailed = uiText{
		"无法保存转发恢复记录：%w",
		"Could not save the forwarding recovery record: %w",
		"無法儲存轉送還原記錄：%w",
	}
	msgEnableForwardingFailed = uiText{
		"无法启用 %s 转发：%w",
		"Could not enable %s forwarding: %w",
		"無法啟用 %s 轉送：%w",
	}
	msgConnectorUnverified = uiText{
		"无法确认应用连接器状态",
		"Could not verify the app connector status.",
		"無法確認應用程式連接器狀態。",
	}
	msgRoutingUnverified = uiText{
		"出口广播已关闭；无法确认其他路由服务，暂时保留系统转发：%s",
		"Advertising stopped. System forwarding was kept because other routing services could not be verified: %s",
		"已停止出口路由通告。無法確認其他路由服務，因此暫時保留系統轉送：%s",
	}
	msgRoutingJournalFailed = uiText{
		"出口广播已关闭；保存转发恢复记录失败：%s",
		"Advertising stopped. Could not save the forwarding recovery record: %s",
		"已停止出口路由通告，但無法儲存轉送還原記錄：%s",
	}
	msgForwardingInUse = uiText{
		"出口广播已关闭；其他子网路由、容器或虚拟机服务仍需系统转发，已保留其设置",
		"Advertising stopped. System forwarding was kept for other subnet routes, containers, or virtual machines.",
		"已停止出口路由通告。其他子網路由、容器或虛擬機器仍需系統轉送，因此保留其設定。",
	}
	msgRestoreForwardingFailed = uiText{
		"出口广播已关闭；恢复 %s 转发失败：%s",
		"Advertising stopped. Could not restore %s forwarding: %s",
		"已停止出口路由通告，但無法還原 %s 轉送：%s",
	}
	msgWriteJournalFailed = uiText{
		"保存转发恢复记录失败：%s",
		"Could not save the forwarding recovery record: %s",
		"無法儲存轉送還原記錄：%s",
	}
	msgDisableUnverified = uiText{
		"关闭后无法确认本机状态：%w",
		"Could not verify the exit node status after disabling it: %w",
		"關閉後無法確認本機出口節點狀態：%w",
	}
	msgStillAdvertising = uiText{
		"本机仍在广播 Exit Node，关闭未生效",
		"This device is still advertising itself as an exit node.",
		"本機仍在通告出口路由，關閉未生效。",
	}
	msgReadJournalFailed = uiText{
		"出口广播已关闭；无法读取转发恢复记录，保留现有系统转发：%s",
		"Advertising stopped. System forwarding was kept because the recovery record could not be read: %s",
		"已停止出口路由通告。無法讀取轉送還原記錄，因此保留系統目前的轉送設定：%s",
	}
	msgExitPreferencesUnverified = uiText{
		"无法读取本机 Exit Node 偏好，未修改设置",
		"Could not read the local exit node preferences. The settings were kept.",
		"無法讀取本機出口節點偏好設定，已保留原有設定。",
	}
	msgExitSignInRequired = uiText{
		"请先登录 Tailscale，再启用本机 Exit Node",
		"Sign in to Tailscale before enabling this device as an exit node.",
		"請先登入 Tailscale，再啟用本機出口節點。",
	}
	msgAdvertisementNotRestored = uiText{
		"无法确认出口广播已恢复",
		"Could not verify that the previous route advertisement was restored.",
		"無法確認出口路由通告是否已還原。",
	}
	msgRollbackIncomplete = uiText{
		"%w；部分恢复失败，请刷新状态并重试关闭：%s",
		"%w. Some settings could not be restored. Refresh the status and try disabling the exit node: %s",
		"%w。部分設定未能還原，請重新整理狀態並重試關閉出口節點：%s",
	}
	msgRollbackComplete = uiText{
		"%w；已恢复操作前设置",
		"%w. Previous settings were restored.",
		"%w。已還原操作前的設定。",
	}
	msgFirewallMode = uiText{
		"当前防火墙模式为 %s，请确认已配置出口转发及 NAT 规则",
		"The firewall mode is %s. Verify exit forwarding and NAT rules.",
		"目前的防火牆模式為 %s，請確認出口轉送與 NAT 規則已設定。",
	}
	msgSnatDisabled = uiText{
		"当前已关闭源地址转换（SNAT），出口流量可能无法正常访问互联网",
		"Source NAT (SNAT) is disabled. Exit traffic may fail to reach the internet.",
		"來源位址轉換（SNAT）已關閉，出口流量可能無法存取網際網路。",
	}
	msgLocalConnectFailed = uiText{
		"无法连接本机 Tailscale：%s",
		"Could not connect the local Tailscale client: %s",
		"無法連線至本機 Tailscale 用戶端：%s",
	}
	msgEnableUnverified = uiText{
		"无法验证启用结果：%w",
		"Could not verify that the exit node was enabled: %w",
		"無法確認出口節點是否已啟用：%w",
	}
	msgExitNotEnabled = uiText{
		"本机连接、出口广播或 IP 转发未全部生效",
		"The connection, route advertisement, or IP forwarding is not active.",
		"本機連線、出口路由通告或 IP 轉送尚未全部生效。",
	}
	msgConfirmExitApproval = uiText{
		"本机 Exit Node 已启用；请在 Tailscale 管理控制台确认允许该设备作为出口节点",
		"This exit node is enabled locally. Confirm its approval in the Tailscale admin console.",
		"本機出口節點已啟用。請在 Tailscale 管理主控台確認這台裝置已獲准作為出口節點。",
	}
)
