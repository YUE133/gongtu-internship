#!/usr/bin/env bash
# 工途部署脚本（在服务器上执行，或本地用 ssh 调用）
# 用法：bash deploy.sh
set -euo pipefail

APP_DIR=/opt/gongtu
BACKUP_DIR=/root/backup
TS=$(date +%Y%m%d-%H%M%S)

echo "==> 1/7 备份现有代码"
mkdir -p "$BACKUP_DIR"
if [ -d "$APP_DIR" ]; then
  tar -czf "$BACKUP_DIR/gongtu-code-$TS.tar.gz" "$APP_DIR" --exclude=node_modules --exclude=web/dist
  echo "    已备份到 $BACKUP_DIR/gongtu-code-$TS.tar.gz"
fi

echo "==> 2/7 安装后端依赖"
cd "$APP_DIR/server"
npm install --omit=dev --registry=https://registry.npmmirror.com

echo "==> 3/7 检查 .env"
if [ ! -f .env ]; then
  echo "    !! 缺少 .env，请先复制 deploy/env.example 并填写"
  exit 1
fi
chmod 600 .env

echo "==> 4/7 构建前端（本地已构建可跳过）"
if [ -d "$APP_DIR/web/node_modules" ]; then
  cd "$APP_DIR/web"
  npm run build
else
  echo "    跳过：web/node_modules 不存在，请上传 dist/"
fi

echo "==> 5/7 创建上传目录"
mkdir -p /opt/gongtu/uploads
chmod 750 /opt/gongtu/uploads

echo "==> 6/7 安装 systemd 服务"
cp "$APP_DIR/deploy/gongtu.service" /etc/systemd/system/gongtu.service
systemctl daemon-reload
systemctl enable gongtu
systemctl restart gongtu
sleep 2
systemctl --no-pager status gongtu | head -20

echo "==> 7/7 健康检查"
curl -fsS http://127.0.0.1:3100/api/v1/health || {
  echo "    !! 健康检查失败，查看日志：journalctl -u gongtu -n 50"
  exit 1
}

echo ""
echo "部署完成。检查清单："
echo "  ufw status | grep 3100"
echo "  free -m"
echo "  curl http://<SERVER_IP>:3100/api/v1/health"
