#!/usr/bin/env bash
# 為 android-design-mode 設定 GitHub Deploy Key，供自動化 git push 使用。
# 用法：./scripts/setup-github-deploy.sh [--register]
set -euo pipefail

REPO="goodmood-creator/android-design-mode"
KEY="$HOME/.ssh/android-design-mode_deploy"
KEY_PUB="${KEY}.pub"
SSH_HOST="github.com-android-design-mode"
REMOTE="git@${SSH_HOST}:${REPO}.git"

if [[ ! -f "$KEY" ]]; then
  ssh-keygen -t ed25519 -f "$KEY" -N "" -C "android-design-mode-deploy@$(hostname -s)"
  chmod 600 "$KEY" "$KEY_PUB"
fi

if ! grep -q "Host ${SSH_HOST}" "$HOME/.ssh/config" 2>/dev/null; then
  mkdir -p "$HOME/.ssh"
  chmod 700 "$HOME/.ssh"
  cat >> "$HOME/.ssh/config" << EOF

Host ${SSH_HOST}
  HostName github.com
  User git
  IdentityFile ${KEY}
  IdentitiesOnly yes
EOF
  chmod 600 "$HOME/.ssh/config"
  echo "✓ 已寫入 ~/.ssh/config → Host ${SSH_HOST}"
fi

cd "$(dirname "$0")/.."
git remote set-url origin "$REMOTE"
echo "✓ git remote origin → $REMOTE"

echo ""
echo "── 公鑰（可貼到 GitHub Deploy keys）──"
cat "$KEY_PUB"
echo "──"
echo "網頁：https://github.com/${REPO}/settings/keys"
echo "  Title: cursor-agent-deploy"
echo "  ✓ Allow write access"
echo ""

if [[ "${1:-}" == "--register" ]]; then
  if ! command -v gh >/dev/null; then
    echo "請安裝 gh CLI，或手動在網頁新增上述公鑰"
    exit 1
  fi
  if ! gh auth status >/dev/null 2>&1; then
    echo "請先執行：gh auth login"
    exit 1
  fi
  gh api "repos/${REPO}/keys" \
    -f title="cursor-agent-deploy" \
    -f key="$(cat "$KEY_PUB")" \
    -F read_only=false
  echo "✓ Deploy key 已透過 gh API 註冊"
fi

echo "測試連線："
ssh -T "git@${SSH_HOST}" 2>&1 || true
echo ""
echo "推送：git push -u origin main"
