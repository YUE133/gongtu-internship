<template>
  <div class="login-wrap">
    <div class="login-box">
      <h1>工途</h1>
      <p class="muted" style="text-align:center;margin-top:-6px">顶岗实习过程管理</p>

      <template v-if="mode === 'login'">
        <label class="label">学号</label>
        <input v-model="studentNo" class="input" placeholder="请输入学号" @keyup.enter="doLogin" />
        <label class="label">密码</label>
        <input v-model="password" type="password" class="input" placeholder="请输入密码" @keyup.enter="doLogin" />
        <p v-if="msg" class="msg">{{ msg }}</p>
        <button class="btn" style="width:100%;margin-top:16px" :disabled="loading" @click="doLogin">
          {{ loading ? '登录中…' : '登录' }}
        </button>
        <p class="muted" style="margin-top:12px;font-size:12px">首次登录密码为 Mdj@学号，登录后需修改</p>
      </template>

      <template v-else>
        <p class="muted" style="margin-bottom:12px">首次登录，请设置新密码</p>
        <label class="label">新密码</label>
        <input v-model="newPwd" type="password" class="input" placeholder="至少 8 位，含三类字符" />
        <label class="label">确认新密码</label>
        <input v-model="newPwd2" type="password" class="input" placeholder="再次输入" />
        <p v-if="msg" class="msg">{{ msg }}</p>
        <button class="btn" style="width:100%;margin-top:16px" :disabled="loading" @click="doChange">
          {{ loading ? '提交中…' : '确认修改' }}
        </button>
      </template>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { api, setToken, setUser } from '../api.js';

const router = useRouter();
const mode = ref('login');
const studentNo = ref('');
const password = ref('');
const newPwd = ref('');
const newPwd2 = ref('');
const tempToken = ref('');
const msg = ref('');
const loading = ref(false);

function goto(user) {
  const roles = user.roles || [];
  if (roles.some((r) => ['school_teacher', 'counselor', 'admin'].includes(r))) {
    router.push('/teacher');
  } else {
    router.push('/student');
  }
}

async function doLogin() {
  msg.value = '';
  if (!studentNo.value || !password.value) {
    msg.value = '请输入学号和密码';
    return;
  }
  loading.value = true;
  try {
    const r = await api.login(studentNo.value, password.value);
    if (r.code === 0) {
      setToken(r.data.accessToken);
      setUser(r.data.user);
      goto(r.data.user);
    } else if (r.code === 2003) {
      tempToken.value = r.data.tempToken;
      mode.value = 'change';
    } else {
      msg.value = r.message || '登录失败';
    }
  } catch (e) {
    msg.value = e.message;
  } finally {
    loading.value = false;
  }
}

async function doChange() {
  msg.value = '';
  if (newPwd.value !== newPwd2.value) {
    msg.value = '两次输入的密码不一致';
    return;
  }
  loading.value = true;
  try {
    const r = await api.changePassword(password.value, newPwd.value, tempToken.value);
    if (r.code === 0) {
      setToken(r.data.accessToken);
      setUser(r.data.user);
      goto(r.data.user);
    } else {
      msg.value = r.message || '修改失败';
    }
  } catch (e) {
    msg.value = e.message;
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped>
.login-wrap {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #eef4ff 0%, #f7f9fc 100%);
}
.login-box {
  width: 360px;
  background: #fff;
  padding: 32px 28px;
  border-radius: 14px;
  box-shadow: 0 8px 30px rgba(31, 41, 55, 0.08);
}
.login-box h1 {
  text-align: center;
  margin: 0 0 4px;
  color: var(--primary);
  letter-spacing: 2px;
}
</style>
