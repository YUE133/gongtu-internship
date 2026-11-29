<template>
  <div class="page">
    <div class="header">
      <h1>教师工作台</h1>
      <div>
        <span class="muted">{{ user?.name }}</span>
        <button class="btn ghost small" style="margin-left:10px" @click="doLogout">退出</button>
      </div>
    </div>

    <div class="card">
      <div style="display:flex;gap:10px;margin-bottom:6px">
        <button class="btn small" :class="{ ghost: tab !== 'reports' }" @click="tab = 'reports'">周报</button>
        <button class="btn small" :class="{ ghost: tab !== 'alerts' }" @click="tab = 'alerts'">
          预警 <span v-if="pendingCount">({{ pendingCount }})</span>
        </button>
      </div>
    </div>

    <div v-if="tab === 'reports'" class="card">
      <h2>学生周报</h2>
      <p v-if="!reports.length" class="muted">暂无数据</p>
      <div v-for="r in reports" :key="r.id" class="list-item" @click="openReport(r.id)">
        <div style="display:flex;justify-content:space-between">
          <span>{{ r.student_name }} · 第 {{ r.week_no }} 周</span>
          <span>
            <span v-if="r.need_attention" class="tag high">需关注</span>
            <span v-if="r.score != null" style="margin-left:8px">{{ r.score }} 分</span>
          </span>
        </div>
        <div class="muted" style="margin-top:4px">{{ r.status }}　{{ r.submitted_at || '' }}</div>
      </div>
    </div>

    <div v-if="tab === 'alerts'" class="card">
      <h2>风险预警</h2>
      <p v-if="!alerts.length" class="muted">暂无预警</p>
      <div v-for="a in alerts" :key="a.id" class="list-item">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <span>
            <span class="tag" :class="a.level">{{ levelText(a.level) }}</span>
            <strong style="margin-left:8px">{{ a.student_name }}</strong>
          </span>
          <span class="muted">{{ a.status }}</span>
        </div>
        <div style="margin:6px 0">{{ a.summary || '（无摘要）' }}</div>
        <button
          v-if="a.status === 'pending'"
          class="btn small"
          @click="confirm(a.id)"
        >确认并开始处置</button>
      </div>
      <p class="muted" style="margin-top:10px;font-size:12px">AI 辅助判断，请人工核实</p>
    </div>

    <div v-if="current" class="card">
      <h2>{{ current.student_name }} · 第 {{ current.week_no }} 周</h2>
      <p style="white-space:pre-wrap">{{ current.content }}</p>
      <template v-if="current.aiReview">
        <hr style="border:none;border-top:1px solid #eee;margin:14px 0" />
        <p><strong>AI 评分：{{ current.aiReview.score }}</strong></p>
        <ul>
          <li v-for="(s, i) in current.aiReview.suggestions" :key="i">{{ s }}</li>
        </ul>
        <p class="muted">内容由 AI 生成，仅供参考</p>
      </template>
      <button class="btn ghost small" @click="current = null">收起</button>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { api, getUser, logout } from '../api.js';

const router = useRouter();
const user = ref(getUser());
const tab = ref('reports');
const reports = ref([]);
const alerts = ref([]);
const current = ref(null);

const pendingCount = computed(() => alerts.value.filter((a) => a.status === 'pending').length);

function levelText(l) {
  return { high: '高风险', medium: '中风险', low: '低风险' }[l] || l;
}
function doLogout() {
  logout();
  router.push('/login');
}

async function load() {
  const [r, a] = await Promise.all([api.reports(1, 50), api.alerts()]);
  reports.value = r.data?.list || [];
  alerts.value = a.data?.list || [];
}

async function openReport(id) {
  const r = await api.report(id);
  if (r.code === 0) current.value = r.data;
}

async function confirm(id) {
  const r = await api.confirmAlert(id, '教师确认');
  if (r.code === 0) await load();
}

onMounted(load);
</script>
