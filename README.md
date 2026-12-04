# Attentive

Attentive 是一个通过 HTTP 接收通知请求、并在 Windows 主机上显示系统通知的 pnpm TypeScript monorepo。

## Codex / Claude Code 插件

仓库中的 `plugins/attentive-notify/` 是 Codex 和 Claude Code
插件目录，使用同一份 `Stop` hook 将完成的非空响应发送到 Attentive
notifier。详细说明见
[插件说明](plugins/attentive-notify/README.md)。

仓库使用根目录的 `.claude-plugin/marketplace.json` 作为唯一 marketplace
入口；Claude Code 直接读取它，Codex 也兼容读取。它指向同一个插件目录。

Codex：

```bash
codex plugin marketplace add https://github.com/q32757468/attentive
codex plugin add attentive-notify@attentive
```

Claude Code：

```text
/plugin marketplace add q32757468/attentive
/plugin install attentive-notify@attentive
```

## 安装与使用（npm / npx）

在 Windows 主机启动 notifier（默认监听 `0.0.0.0:8765`，仅本机使用可加 `--host 127.0.0.1`）：

```bash
npx @attentive-kit/notifier
# 或全局安装
npm install --global @attentive-kit/notifier
attentive-notifier
```

发送通知：

```bash
npx @attentive-kit/cli notify \
  --title "构建完成" \
  --body "任务执行成功"
# 或全局安装
npm install --global @attentive-kit/cli
attentive notify --title "构建完成" --body "任务执行成功"
```

更多说明见 [CLI 说明](packages/cli/README.md) 与 [Notifier 说明](packages/notifier/README.md)。

## 开发

```bash
pnpm install
pnpm run check
pnpm run build
```

启动 notifier：

```bash
pnpm run notifier
```

发送通知：

```bash
pnpm run notify -- \
  --title "构建完成" \
  --body "任务执行成功" \
  --source "ci" \
  --url "https://example.com/build/123"
```

指定 notifier 服务地址时：

```bash
pnpm run notify -- \
  --title "构建完成" \
  --body "任务执行成功" \
  --notifier-url "http://192.168.31.17:8765"
```

也可以构建后使用 `packages/notifier/dist/cli.js` 和 `packages/cli/dist/cli.js`。CLI 的 notifier 地址优先级为：命令行 `--notifier-url`、`ATTENTIVE_NOTIFIER_URL`、配置文件、默认值 `http://127.0.0.1:8765`。

配置文件默认位于 Windows 的 `%APPDATA%/Attentive/config.json`，其他系统的 `~/.config/attentive/config.json`，格式如下：

```json
{
  "notifierUrl": "http://192.168.1.10:8765"
}
```

HTTP 接口：

- `GET /health`
- `POST /api/v1/notifications`

## VS Code 窗口上下文 IPC

构建并安装本地 VS Code 扩展：

```bash
pnpm --dir packages/vscode-extension run package:vsix
```

安装生成的 VSIX 后，新建或重启 VS Code 集成终端。扩展会向终端贡献当前 Extension Host 激活期间的本地 IPC endpoint；CLI 在发送前查询来源窗口的 `focused` 状态和 callback URI。窗口聚焦时输出抑制原因且不联系 Notifier，失焦时在没有显式 `--url` 的情况下，点击会回到启动 CLI 的 VS Code 窗口。IPC 不可用时会 fail-open 发送普通通知。

如需检查是否生效，运行 **Attentive: Show VS Code Integration Status**。窗口重载后恢复的旧终端可能持有已失效 endpoint；重启终端即可获得新 endpoint。

详细规格见 [VS Code 窗口上下文 IPC 实施规格](docs/SPEC/VSCODE_WINDOW_CONTEXT_IPC_SPEC.md)，技术决策见 [ADR-0003](docs/ADR/0003-vscode-window-context-ipc.md)。
