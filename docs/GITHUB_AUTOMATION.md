# GitHub 自動化 Git 存取

本 repo 使用 **Deploy Key**（單一 repo 專用 SSH 金鑰），比 PAT 更適合 Cursor Agent 自動 push。

## 一鍵設定

```bash
cd android-design-mode
chmod +x scripts/setup-github-deploy.sh
./scripts/setup-github-deploy.sh
```

腳本會：

1. 產生 `~/.ssh/android-design-mode_deploy`（若不存在）
2. 設定 `~/.ssh/config` 別名 `github.com-android-design-mode`
3. 將 `origin` 改為 `git@github.com-android-design-mode:goodmood-creator/android-design-mode.git`

## 註冊 Deploy Key（二選一）

### A. 網頁（你提供的連結）

1. 開啟 https://github.com/goodmood-creator/android-design-mode/settings/keys/new
2. **Title**：`cursor-agent-deploy`
3. **Key**：貼上腳本輸出的公鑰（`ssh-ed25519 AAAA...`）
4. 勾選 **Allow write access**
5. Add key

### B. gh CLI 自動註冊（需先 `gh auth login`）

```bash
gh auth login
./scripts/setup-github-deploy.sh --register
```

## 驗證與推送

```bash
ssh -T git@github.com-android-design-mode
git push -u origin main
```

## 安全注意

- **私鑰** 僅存於 `~/.ssh/android-design-mode_deploy`，勿 commit 到 repo
- Deploy Key 僅能存取此單一 repository
- 若需撤銷：GitHub → Settings → Deploy keys → Delete

## HTTPS + PAT（替代方案）

若偏好 Token 而非 SSH：

```bash
git remote set-url origin https://github.com/goodmood-creator/android-design-mode.git
# 推送時使用者名：goodmood-creator，密碼：Fine-grained PAT（repo Contents: Read and write）
```

PAT 請存於系統 Keychain 或 `gh auth setup-git`，**不要**寫入 `.env` 或 commit。

## Cursor Agent

Agent 推送前確認：

```bash
git remote -v   # 應為 github.com-android-design-mode
ssh -T git@github.com-android-design-mode
```
