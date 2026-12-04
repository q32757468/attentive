# Notifier 发布

`@attentive-kit/notifier` 通过正式 GitHub Release 发布到 npm。Release 发布后，
[`publish-notifier.yml`](../.github/workflows/publish-notifier.yml) 会自动校验、构建、测试，并通过 npm Trusted Publishing 发布包。

## 首次发布前置准备（仅第一次需要）

npm Trusted Publishing（OIDC）要求包先存在于 npm registry 中，才能绑定 GitHub Actions workflow：

1. 确认代码已在仓库中准备就绪并通过校验：

   ```bash
   pnpm install --frozen-lockfile
   pnpm typecheck
   pnpm test
   pnpm build
   pnpm --dir packages/notifier pack
   ```

2. 在本地使用 `npm login` 登录后，手动发布首个初始版本（例如 `0.1.0`）：

   ```bash
   npm publish packages/notifier/attentive-kit-notifier-0.1.0.tgz --access public --registry=https://registry.npmjs.org/
   ```

   发布后删掉本地生成的 `.tgz` 压缩包，不要提交到仓库。

3. 前往 npmjs.com 的 `@attentive-kit/notifier` → **Settings → Trusted publishing**，添加 GitHub Actions Trusted Publisher：
   - **Organization / User**：`q32757468`
   - **Repository**：`attentive`
   - **Workflow filename**：`publish-notifier.yml`
   - **Environment name**：`npm`

完成以上配置后，后续所有版本发布都无需人工持有长期 token，全部通过 GitHub Release + OIDC 自动完成。

## 常规发布步骤

1. 从最新的 `main` 创建发布分支，将 [`packages/notifier/package.json`](../packages/notifier/package.json) 中的 `version` 更新为目标版本：

   ```bash
   git switch main
   git pull --ff-only origin main
   git switch -c release/notifier-vX.Y.Z
   pnpm install
   pnpm typecheck
   pnpm test
   pnpm build
   ```

   如果 `pnpm-lock.yaml` 有变化，需要一并提交。

2. 提交版本变更，创建 PR 并合并到 `main`。

3. 在 GitHub 仓库的 **Releases → Draft a new release** 中创建 Release：

   - Tag：`notifier-vX.Y.Z`，版本必须与 `packages/notifier/package.json` 完全一致；
   - Target：版本 PR 合并到 `main` 后的 commit；
   - 不勾选 **Set as a pre-release**；
   - 填写 Release notes，然后点击 **Publish release**。

4. 在 GitHub Actions 中等待 **Publish Notifier to npm** workflow 完成。如果 `npm` Environment 要求审批，核对 tag 和 commit 后批准。

5. 验证 npm 包（建议在 Windows 主机上同时验证通知弹窗与点击跳转）：

   ```bash
   npm view @attentive-kit/notifier@X.Y.Z --registry=https://registry.npmjs.org/
   npx @attentive-kit/notifier@X.Y.Z --help
   npx @attentive-kit/notifier@X.Y.Z --version
   ```

## 注意事项

- 只有发布正式 GitHub Release 才会触发 npm 发布；仅 push tag 不会发布。
- 不要在 workflow 中添加 `NPM_TOKEN` 或 `NODE_AUTH_TOKEN`。
- npm 上的同名同版本不能覆盖。若 workflow 提示已存在版本的 tarball 不一致，应停止发布并排查，不要改写或重发该版本。
- Release tag 格式必须是稳定版本 `notifier-vX.Y.Z`，当前流程不支持 prerelease。
