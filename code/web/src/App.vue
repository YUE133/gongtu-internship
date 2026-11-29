<template>
  <router-view />
</template>

<style>
:root {
  --primary: #2f6fed;
  --bg: #f5f7fa;
  --text: #1f2937;
  --muted: #6b7280;
  --danger: #dc2626;
  --warn: #d97706;
  --border: #e5e7eb;
}

* { box-sizing: border-box; }

body {
  margin: 0;
  font-family: -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif;
  background: var(--bg);
  color: var(--text);
  font-size: 14px;
}

.page { max-width: 960px; margin: 0 auto; padding: 20px 16px 60px; }
.card {
  background: #fff;
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 18px;
  margin-bottom: 16px;
}
.card h2 { margin: 0 0 14px; font-size: 17px; }
.row { display: flex; gap: 12px; flex-wrap: wrap; }
.row > * { flex: 1; min-width: 160px; }

.input, .textarea, .select {
  width: 100%;
  padding: 9px 11px;
  border: 1px solid var(--border);
  border-radius: 7px;
  font-size: 14px;
  font-family: inherit;
  background: #fff;
}
.textarea { min-height: 90px; resize: vertical; }
.label { display: block; margin: 10px 0 5px; color: var(--muted); font-size: 13px; }

.btn {
  display: inline-block;
  padding: 9px 18px;
  border: none;
  border-radius: 7px;
  background: var(--primary);
  color: #fff;
  font-size: 14px;
  cursor: pointer;
}
.btn:disabled { opacity: .6; cursor: not-allowed; }
.btn.ghost { background: #fff; color: var(--primary); border: 1px solid var(--primary); }
.btn.small { padding: 5px 12px; font-size: 13px; }

.tag { display: inline-block; padding: 2px 8px; border-radius: 20px; font-size: 12px; }
.tag.high { background: #fee2e2; color: var(--danger); }
.tag.medium { background: #fef3c7; color: var(--warn); }
.tag.low { background: #e0f2fe; color: #0369a1; }
.tag.ok { background: #dcfce7; color: #15803d; }
.tag.muted { background: #f3f4f6; color: var(--muted); }

.msg { color: var(--danger); font-size: 13px; margin: 8px 0; }
.muted { color: var(--muted); font-size: 13px; }
.list-item {
  border-bottom: 1px solid #f1f2f4;
  padding: 12px 0;
  cursor: pointer;
}
.list-item:last-child { border-bottom: none; }
.list-item:hover { background: #fafbfc; }

.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}
.header h1 { font-size: 20px; margin: 0; }
</style>
