<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { useVotingStore } from '../stores/voting';
import { useConnectionStore } from '../stores/connection';
import { showConfirmDialog } from 'vant';
import VotingDock from '../components/VotingDock.vue';
import ProgramCard from '../components/ProgramCard.vue';

const router = useRouter();
const votingStore = useVotingStore();
const connectionStore = useConnectionStore();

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
});
</script>

<template>
  <div class="vote-view">
    <!-- Sticky Header Container -->
    <div class="sticky-header">
      <!-- Header -->
      <header class="page-header">
        <!-- 第一行：昵称 | 节目投票 | 连接状态 -->
        <div class="header-row header-row-top">
          <span class="user-name">{{ connectionStore.userName || '访客' }}</span>
          <h1 class="page-title">节目投票</h1>
          <span class="status-indicator" :class="{ active: connectionStore.isConnected }">
            <span class="status-dot" :class="{ pulsing: connectionStore.isConnected }"></span>
            已连接 {{ connectionStore.latency }}ms
          </span>
        </div>
        <!-- 第二行：退出 | 进度环 -->
        <div class="header-row header-row-bottom">
          <span class="logout-btn" @click="handleLogout">退出</span>
          <div class="progress-ring">
            <svg viewBox="0 0 36 36" class="circular-progress">
              <path class="circle-bg" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
              <path class="circle-progress" :stroke-dasharray="`${votingStore.totalTicketCount > 0 ? (votingStore.usedTicketCount / votingStore.totalTicketCount) * 100 : 0}, 100`"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
            </svg>
            <span class="progress-text">{{ votingStore.usedTicketCount }}/{{ votingStore.totalTicketCount }}</span>
          </div>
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
      />
    </main>

    <!-- Voting Dock -->
    <VotingDock />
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
  padding: $spacing-md $spacing-lg;
  padding-top: calc(env(safe-area-inset-top) + #{$spacing-md});
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.header-row-top {
  .user-name {
    flex: 1;
    text-align: left;
  }
  .page-title {
    flex: 1;
    text-align: center;
  }
  .status-indicator {
    flex: 1;
    justify-content: flex-end;
  }
}

.header-row-bottom {
  .logout-btn {
    flex: 1;
    text-align: left;
  }
  .progress-ring {
    // 保持右侧
  }
}

.page-title {
  font-size: $font-size-lg;
  font-weight: bold;
  color: $color-text-inverse;
}

.user-name {
  font-size: $font-size-sm;
  color: $color-gold;
}

.status-indicator {
  display: flex;
  align-items: center;
  gap: 4px;
  color: $color-text-secondary;
  font-size: $font-size-xs;

  &.active {
    color: #22c55e;
  }
}

.logout-btn {
  color: #999;
  cursor: pointer;
  padding: 2px 6px;
  border-radius: 4px;
  transition: all 0.2s;

  &:active {
    background: rgba(255, 255, 255, 0.1);
    color: #fff;
  }
}

.status-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #666;

  &.pulsing {
    background: #22c55e;
    animation: pulse-dot 1.5s ease-in-out infinite;
  }
}

.progress-ring {
  position: relative;
  width: 48px;
  height: 48px;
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

@keyframes pulse-dot {
  0%, 100% { opacity: 1; box-shadow: 0 0 0 0 rgba(34, 197, 94, 0.4); }
  50% { opacity: 0.8; box-shadow: 0 0 0 4px rgba(34, 197, 94, 0); }
}
</style>

