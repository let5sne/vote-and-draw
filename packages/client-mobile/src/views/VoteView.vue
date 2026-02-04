<script setup lang="ts">
import { ref, computed, onMounted, nextTick } from 'vue';
import { useRouter } from 'vue-router';
import { useVotingStore } from '../stores/voting';
import { useConnectionStore } from '../stores/connection';
import { showConfirmDialog, showToast } from 'vant';
import VotingDock from '../components/VotingDock.vue';
import ProgramCard from '../components/ProgramCard.vue';
import OnboardingTour from '../components/OnboardingTour.vue';
import { useOnboarding } from '../composables/useOnboarding';

// Onboarding
const { showTour, currentStep, shouldShowTour, start: startTour, next, skip, complete, reset: resetOnboarding } = useOnboarding();

const tourSteps = [
  {
    content: '欢迎参与节目投票！您有 7 张选票，可以为喜欢的节目投出不同奖项。',
    position: 'center' as const,
  },
  {
    target: '[data-tour="voting-status"]',
    content: '请留意这里的投票状态，当显示"投票进行中"时才能开始投票。',
    position: 'bottom' as const,
  },
  {
    target: '[data-tour="voting-dock"]',
    content: '第一步：选择一个奖项。每个奖项只能投给一个节目。可以横向滑动选择奖项。',
    position: 'top' as const,
  },
  {
    target: '[data-tour="program-card"]',
    content: '第二步：点击节目卡片，将选中的奖项投给它。',
    position: 'bottom' as const,
  },
  {
    target: '[data-tour="progress-ring"]',
    content: '这里显示您的投票进度，完成所有投票即可。',
    position: 'bottom' as const,
  },
];

const router = useRouter();
const votingStore = useVotingStore();
const connectionStore = useConnectionStore();

// 头像相关状态
const userAvatar = ref<string | null>(null);
const isLoadingAvatar = ref(false);

// 获取头像授权
async function handleAvatarClick() {
  if (isLoadingAvatar.value) return;

  // 如果已有头像，不做处理
  if (userAvatar.value) return;

  isLoadingAvatar.value = true;
  try {
    // 获取 snsapi_userinfo 授权 URL
    const apiUrl = import.meta.env.VITE_API_URL || '';
    const currentUrl = window.location.href.split('?')[0];
    const res = await fetch(`${apiUrl}/api/mp/auth-url?scope=snsapi_userinfo&redirect_uri=${encodeURIComponent(currentUrl)}`);
    const data = await res.json();

    if (data.success && data.data?.authUrl) {
      // 保存 state 到 localStorage
      localStorage.setItem('avatar_auth_state', data.data.state);
      // 跳转到微信授权页面
      window.location.href = data.data.authUrl;
    } else {
      showToast('获取授权链接失败');
    }
  } catch (error) {
    console.error('Failed to get auth URL:', error);
    showToast('网络错误');
  } finally {
    isLoadingAvatar.value = false;
  }
}

// 处理授权回调
async function handleAuthCallback() {
  const urlParams = new URLSearchParams(window.location.search);
  const code = urlParams.get('code');
  const state = urlParams.get('state');
  const savedState = localStorage.getItem('avatar_auth_state');

  if (code && state && savedState === state) {
    localStorage.removeItem('avatar_auth_state');
    // 清除 URL 参数
    window.history.replaceState({}, '', window.location.pathname);

    try {
      const apiUrl = import.meta.env.VITE_API_URL || '';
      const res = await fetch(`${apiUrl}/api/mp/upgrade-auth`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code,
          state,
          userId: connectionStore.userId,
        }),
      });
      const data = await res.json();
      if (data.success && data.data?.avatar) {
        userAvatar.value = data.data.avatar;
        showToast('头像获取成功');
      }
    } catch (error) {
      console.error('Failed to upgrade auth:', error);
    }
  }
}

// 跳转到摇一摇页面
function goToShake() {
  router.push('/shake');
}

// Use server-synced programs from voting store
const programs = computed(() => {
  // If no programs from server, show default list
  if (votingStore.programs.length === 0) {
    return [
      { id: 'p1', name: '龙腾四海', teamName: '市场部', performer: '张三、李四', order: 1, remark: '赞美节目如琥珀般凝固了某个经典、美好、闪光的瞬间，适合怀旧、温情、经典的表演。', status: 'pending' as const, votes: 0 },
      { id: 'p2', name: '金马奔腾', teamName: '技术部', performer: '王五、赵六', order: 2, remark: '强调节目留下了值得回味的\'声音\'，可以是歌声、朗诵声，甚至是幽默的回响。适配唱、诵、幽默类节目。', status: 'pending' as const, votes: 0 },
      { id: 'p3', name: '春风得意', teamName: '人力资源部', performer: '刘七、陈八', order: 3, remark: '赞美节目引发了跨越时代的共鸣，无论是家国情怀、青春记忆还是职场幽默。适配有感染力、引发集体回忆的节目。', status: 'pending' as const, votes: 0 },
      { id: 'p4', name: '鸿运当头', teamName: '财务部', performer: '周九、吴十', order: 4, remark: '形容节目用声音和表演编织了一个时代的梦境，画面感强。适配意境优美、故事性强或对唱情歌类节目。', status: 'pending' as const, votes: 0 },
      { id: 'p5', name: '马到成功', teamName: '运营部', performer: '郑十一、冯十二', order: 5, remark: '既指复刻了过去的潮流，也指创造了今晚的潮流。适配活力四射、改编新颖、引领现场气氛的节目。', status: 'pending' as const, votes: 0 },
      { id: 'p6', name: '一马当先', teamName: '产品部', performer: '孙十三、杨十四', order: 6, remark: '强调节目的独特韵味与精心打磨，可以是深情的独唱，也可以是巧妙的改编，突出\'独特\'和\'匠心\'。', status: 'pending' as const, votes: 0 },
      { id: 'p7', name: '万马奔腾', teamName: '设计部', performer: '何十五、林十六', order: 7, remark: '赞美节目与\'复古70-80\'主题高度契合，与时代精神同频共振。适配主题鲜明、情怀真挚的集体性节目。', status: 'pending' as const, votes: 0 },
    ];
  }
  return votingStore.programs;
});

// Voting status message
const votingStatusMessage = computed(() => {
  if (!votingStore.votingOpen) return '投票尚未开始';
  return '投票进行中';
});

// Logout handler
async function handleLogout() {
  try {
    await showConfirmDialog({
      title: '退出登录',
      message: '确定要退出登录吗？',
      confirmButtonText: '确定',
      cancelButtonText: '取消',
    });
    resetOnboarding(); // 重置引导状态，下次登录可再次查看
    connectionStore.logout();
    router.replace('/');
  } catch {
    // User cancelled
  }
}

onMounted(() => {
  if (!connectionStore.isConnected) {
    connectionStore.connect();
  }
  // 处理头像授权回调
  handleAuthCallback();
  // Start onboarding tour if not completed
  if (shouldShowTour.value) {
    nextTick(() => {
      setTimeout(startTour, 500);
    });
  }
});
</script>

<template>
  <div class="vote-view">
    <!-- Sticky Header Container -->
    <div class="sticky-header">
      <!-- Header: 单行布局 -->
      <header class="page-header">
        <!-- 左侧：头像 + 昵称 + 退出 -->
        <div class="header-left">
          <div class="avatar-wrapper" @click="handleAvatarClick">
            <img v-if="userAvatar" :src="userAvatar" class="user-avatar" alt="头像" />
            <div v-else class="avatar-placeholder" :class="{ loading: isLoadingAvatar }">
              <span v-if="!isLoadingAvatar">+</span>
              <span v-else class="loading-spinner"></span>
            </div>
          </div>
          <div class="user-info">
            <span class="user-name">{{ connectionStore.userName || '访客' }}</span>
            <span class="logout-btn" @click="handleLogout">退出</span>
          </div>
        </div>
        <!-- 中间：投票状态 -->
        <span class="voting-status" :class="{ active: votingStore.votingOpen }" data-tour="voting-status">
          <span class="status-dot" :class="{ pulsing: votingStore.votingOpen }"></span>
          {{ votingStatusMessage }}
        </span>
        <!-- 右侧：进度环 -->
        <div class="progress-ring" data-tour="progress-ring">
          <svg viewBox="0 0 36 36" class="circular-progress">
            <path class="circle-bg" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
            <path class="circle-progress" :stroke-dasharray="`${votingStore.totalTicketCount > 0 ? (votingStore.usedTicketCount / votingStore.totalTicketCount) * 100 : 0}, 100`"
              d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
          </svg>
          <span class="progress-text">{{ votingStore.usedTicketCount }}/{{ votingStore.totalTicketCount }}</span>
        </div>
      </header>
    </div>

    <!-- Program List -->
    <main class="program-list">
      <ProgramCard
        v-for="(program, index) in programs"
        :key="program.id"
        :program-id="program.id"
        :program-name="program.name"
        :team-name="program.teamName"
        :performer="(program as any).performer"
        :remark="(program as any).remark"
        :index="index"
        :status="program.status"
        :is-current="program.id === votingStore.currentProgramId"
        :data-tour="index === 0 ? 'program-card' : undefined"
      />
    </main>

    <!-- Voting Dock -->
    <VotingDock />

    <!-- 摇一摇悬浮按钮 (暂时隐藏) -->
    <!-- <button class="shake-fab" @click="goToShake">
      <span class="shake-icon">🎉</span>
      <span class="shake-label">摇一摇</span>
    </button> -->

    <!-- Onboarding Tour -->
    <OnboardingTour
      :steps="tourSteps"
      :show="showTour"
      :current-step="currentStep"
      @next="next"
      @skip="skip"
      @complete="complete"
    />
  </div>
</template>

<style lang="scss" scoped>
@use '../assets/styles/variables.scss' as *;

.vote-view {
  min-height: 100vh;
  background: $color-bg-primary;
  padding-bottom: 120px;
}

.sticky-header {
  position: sticky;
  top: 0;
  z-index: $z-index-sticky;
}

.page-header {
  background: $color-surface-glass;
  backdrop-filter: $backdrop-blur;
  -webkit-backdrop-filter: $backdrop-blur;
  padding: $spacing-sm $spacing-md;
  padding-top: calc(env(safe-area-inset-top) + #{$spacing-sm});
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 80px;
}

.avatar-wrapper {
  cursor: pointer;
}

.user-avatar {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  object-fit: cover;
  border: 2px solid $color-gold;
}

.avatar-placeholder {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.1);
  border: 2px dashed rgba(255, 255, 255, 0.3);
  display: flex;
  align-items: center;
  justify-content: center;
  color: rgba(255, 255, 255, 0.5);
  font-size: 18px;
  transition: all 0.2s;

  &:active {
    background: rgba(255, 255, 255, 0.2);
  }

  &.loading {
    border-color: $color-gold;
  }
}

.loading-spinner {
  width: 16px;
  height: 16px;
  border: 2px solid rgba(255, 255, 255, 0.3);
  border-top-color: $color-gold;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

.user-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.voting-status {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  flex: 1;
  font-size: $font-size-sm;
  color: rgba(255, 255, 255, 0.6);

  &.active {
    color: #22c55e;
  }
}

.status-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.4);

  &.pulsing {
    background: #22c55e;
    animation: pulse-dot 1.5s ease-in-out infinite;
  }
}

.user-name {
  font-size: $font-size-sm;
  color: $color-gold;
}

.logout-btn {
  color: rgba(255, 255, 255, 0.6);
  font-size: $font-size-xs;
  cursor: pointer;

  &:active {
    color: #fff;
  }
}

.progress-ring {
  position: relative;
  width: 56px;
  height: 56px;
}

.circular-progress {
  width: 100%;
  height: 100%;
  transform: rotate(-90deg);
}

.circle-bg {
  fill: none;
  stroke: rgba(255, 255, 255, 0.3);
  stroke-width: 3;
}

.circle-progress {
  fill: none;
  stroke: $color-gold;
  stroke-width: 3;
  stroke-linecap: round;
  transition: stroke-dasharray 0.3s ease;
}

.progress-ring .progress-text {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  font-size: $font-size-xs;
  font-weight: bold;
  color: $color-text-inverse;
}

.program-list {
  padding: $spacing-md;
  display: flex;
  flex-direction: column;
  gap: $spacing-lg;
}

// 摇一摇悬浮按钮
.shake-fab {
  position: fixed;
  right: 16px;
  bottom: 180px;
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: linear-gradient(135deg, $color-gold 0%, #d4a84b 100%);
  border: none;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  z-index: 100;
  transition: transform 0.2s, box-shadow 0.2s;

  &:active {
    transform: scale(0.95);
  }
}

.shake-icon {
  font-size: 20px;
  line-height: 1;
}

.shake-label {
  font-size: 10px;
  color: #1a0a0a;
  font-weight: 600;
  margin-top: 2px;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

@keyframes pulse-dot {
  0%, 100% { opacity: 1; box-shadow: 0 0 0 0 rgba(34, 197, 94, 0.4); }
  50% { opacity: 0.8; box-shadow: 0 0 0 4px rgba(34, 197, 94, 0); }
}
</style>

