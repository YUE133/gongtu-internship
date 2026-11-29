<template>
  <div class="page">
    <div class="header">
      <h1>我的实习</h1>
      <div>
        <span class="muted">{{ user?.name }}</span>
        <button class="btn ghost small" style="margin-left:10px" @click="doLogout">退出</button>
      </div>
    </div>

    <div v-if="placement" class="card">
      <h2>{{ placement.enterprise_name }} · {{ placement.position_name }}</h2>
      <p class="muted">{{ placement.batch_name }}　{{ placement.start_date }} 至 {{ placement.end_date || '未定' }}</p>
      <div v-if="placement.checkin_enabled">
        <button class="btn" :disabled="checkinLoading" @click="doCheckin">
          {{ checkinLoading ? '定位中…' : '定位签到' }}
        </button>
        <span v-if="checkinMsg" class="muted" style="margin-left:12px">{{ checkinMsg }}</span>
      </div>
    </div>
    <div v-else class="card"><p class="muted">暂无进行中的实习安排，请联系指导老师</p></div>

    <div class="card">
      <h2>提交周报</h2>
      <div class="row">
        <div>
          <label class="label">周次</label>
          <input v-model.number="form.weekNo" type="number" class="input" placeholder="如 8" />
        </div>
        <div>
          <label class="label">本周周一日期</label>
          <input v-model="form.weekStart" type="date" class="input" />
        </div>
      </div>
      <label class="label">本周工作内容（不少于 100 字）</label>
      <textarea v-model="form.content" class="textarea" placeholder="写清楚做了什么、怎么做的"></textarea>
      <label class="label">遇到的问题</label>
      <textarea v-model="form.problem" class="textarea" style="min-height:60px"></textarea>
      <label class="label">收获与成长</label>
      <textarea v-model="form.harvest" class="textarea" style="min-height:60px"></textarea>
      <label class="label">下周计划</label>
      <textarea v-model="form.plan" class="textarea" style="min-height:60px"></textarea>
      <p v-if="submitMsg" class="msg">{{ submitMsg }}</p>
      <button class="btn" style="margin-top:14px" :disabled="submitting" @click="submit">
        {{ submitting ? '提交中…' : '提交周报' }}
      </button>
    </div>

    <div class="card">
      <h2>我的周报</h2>
      <p v-if="!reports.length" class="muted">还没有周报</p>
      <div v-for="r in reports" :key="r.id" class="list-item" @click="openReport(r.id)">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <span>第 {{ r.week_no }} 周</span>
          <span>
            <span class="tag" :class="r.status === 'reviewed' ? 'ok' : 'muted'">
              {{ statusText(r.status) }}
            </span>
            <span v-if="r.score != null" style="margin-left:8px">{{ r.score }} 分</span>
            <span v-if="r.need_attention" class="tag high" style="margin-left:8px">需关注</span>
          </span>
        </div>
        <div class="muted" style="margin-top:4px">{{ r.submitted_at || '未提交' }}</div>
      </div>
    </div>

    <div v-if="current" class="card">
      <h2>第 {{ current.week_no }} 周 · AI 批改</h2>
      <template v-if="current.aiReview">
        <p style="font-size:22px;margin:0 0 10px">
          <strong>{{ current.aiReview.score }}</strong> <span class="muted">/ 100</span>
        </p>
        <div v-for="(v, k) in current.aiReview.dimensions" :key="k" style="margin-bottom:10px">
          <strong>{{ dimName(k) }}：{{ v.score }}</strong>
          <div class="muted">{{ v.comment }}</div>
        </div>
        <p><strong>亮点</strong></p>
        <ul><li v-for="(h, i) in current.aiReview.highlights" :key="i">{{ h }}</li></ul>
        <p><strong>建议</strong></p>
        <ul><li v-for="(s, i) in current.aiReview.suggestions" :key="i">{{ s }}</li></ul>
        <p class="muted">内容由 AI 生成，仅供参考</p>
      </template>
      <p v-else class="muted">AI 批改中，请稍后刷新</p>
      <button class="btn ghost small" @click="current = null">收起</button>
    </div>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { api, getUser, logout } from '../api.js';

const router = useRouter();
const user = ref(getUser());
const placement = ref(null);
const reports = ref([]);
const current = ref(null);
const submitting = ref(false);
const submitMsg = ref('');
const checkinLoading = ref(false);
const checkinMsg = ref('');

const form = reactive({
  weekNo: 1,
  weekStart: '',
  content: '',
  problem: '',
  harvest: '',
  plan: '',
});

function statusText(s) {
  return { draft: '草稿', submitted: '已提交', reviewed: '已批改', overdue: '逾期' }[s] || s;
}
function dimName(k) {
  return { skill_growth: '技能成长', professionalism: '职业素养', problem_solving: '问题解决' }[k] || k;
}
function doLogout() {
  logout();
  router.push('/login');
}

async function load() {
  const [p, r] = await Promise.all([api.myPlacement(), api.reports(1, 50)]);
  placement.value = p.data;
  reports.value = r.data?.list || [];
}

async function submit() {
  submitMsg.value = '';
  if (!placement.value) {
    submitMsg.value = '暂无实习安排';
    return;
  }
  if (!form.weekNo || !form.weekStart || form.content.trim().length < 100) {
    submitMsg.value = '请填写周次、日期，正文不少于 100 字';
    return;
  }
  submitting.value = true;
  try {
    const r = await api.submitReport({
      placementId: placement.value.id,
      ...form,
      submit: true,
    });
    if (r.code === 0) {
      submitMsg.value = '提交成功，AI 正在批改（约 30 秒）';
      form.content = '';
      form.problem = '';
      form.harvest = '';
      form.plan = '';
      await load();
    } else {
      submitMsg.value = r.message || '提交失败';
    }
  } catch (e) {
    submitMsg.value = e.message;
  } finally {
    submitting.value = false;
  }
}

async function openReport(id) {
  const r = await api.report(id);
  if (r.code === 0) current.value = r.data;
}

function doCheckin() {
  if (!navigator.geolocation) {
    checkinMsg.value = '当前浏览器不支持定位';
    return;
  }
  checkinLoading.value = true;
  checkinMsg.value = '';
  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      try {
        const r = await api.checkin({
          placementId: placement.value.id,
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy),
          source: 'gps',
          authGranted: true,
        });
        if (r.code === 0) {
          const map = { on_site: '已签到（在岗）', off_site: '已记录（异地打卡，待老师确认）', uncertain: '已记录（定位精度不足）' };
          checkinMsg.value = map[r.data.status] || '已签到';
        } else {
          checkinMsg.value = r.message;
        }
      } catch (e) {
        checkinMsg.value = e.message;
      } finally {
        checkinLoading.value = false;
      }
    },
    (err) => {
      checkinLoading.value = false;
      checkinMsg.value = '未获得定位授权：' + err.message;
    },
    { enableHighAccuracy: true, timeout: 10000 }
  );
}

onMounted(load);
</script>
