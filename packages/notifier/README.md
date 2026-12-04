# @attentive-kit/notifier

Attentive 的桌面通知服务端，通过 HTTP 接收来自 `@attentive-kit/cli`（或兼容客户端）的通知请求，并在 Windows 主机上显示系统通知。

## 环境要求

- Node.js 18.18 或更高版本
- Windows 主机（用于发送 Windows Toast 通知并响应点击跳转）

## 安装与启动

```bash
npm install --global @attentive-kit/notifier
attentive-notifier
```

也可以通过 `npx` 直接启动：

```bash
npx @attentive-kit/notifier
```

启动后默认监听 `0.0.0.0:8765`。

## 命令行选项

```text
--host <address>  监听地址（默认：0.0.0.0）
--port <port>     监听端口（默认：8765）
-v, --version     显示版本号
-h, --help        显示帮助
```

## 环境变量

配置优先级为：命令行参数 > 环境变量 > 默认值。

- `ATTENTIVE_NOTIFIER_HOST`：默认监听地址
- `ATTENTIVE_NOTIFIER_PORT`：默认监听端口（`0`-`65535` 的整数）

仅在本机监听的示例：

```bash
attentive-notifier --host 127.0.0.1 --port 8765
```

## HTTP 接口

- `GET /health`：健康检查，返回 `200` 和 `{"status":"ok"}`
- `POST /api/v1/notifications`：接收通知请求，支持 `title`、`body`、`source`、`action`（`http` / `https` / `vscode` URI）和 `metadata`

## 安全注意事项

- Notifier 默认监听 `0.0.0.0:8765` 且不提供认证，方便 WSL、容器或受信任的局域网设备调用。
- 请勿在不可信网络中暴露该端口，并按需配置 Windows 防火墙规则；如果只需本机调用（或通过 SSH 端口转发），请指定 `--host 127.0.0.1` 或设置 `ATTENTIVE_NOTIFIER_HOST=127.0.0.1`。

## License

MIT
