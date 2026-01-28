<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import { useDisplayStore } from '../stores/display';
import PostcardGrid from '../components/PostcardGrid.vue';
import type { VotingProgram, AdminState, AwardConfig } from '@gala/shared/types';
import { SOCKET_EVENTS } from '@gala/shared/constants';

const router = useRouter();
const displayStore = useDisplayStore();

// 节目列表
const programs = ref<VotingProgram[]>([]);
const awards = ref<AwardConfig[]>([]);
const votingOpen = ref(false);
const totalVotes = ref(0);

// Grid ref for stamp animation targeting
const gridRef = ref<InstanceType<typeof PostcardGrid> | null>(null);

// 格式化投票总数
const formattedVotes = computed(() => {
  return totalVotes.value.toLocaleString();
});

function goBack() {
  router.push('/');
}

// 处理状态同步
function handleStateSync(state: AdminState) {
  programs.value = state.voting.programs;
  awards.value = state.voting.awards || [];
  votingOpen.value = state.voting.subPhase === 'OPEN';
  totalVotes.value = state.voting.totalVotes;
}

// 监听投票更新事件
function handleVoteUpdate(data: { candidateId: string; totalVotes?: number; programVotes?: number; delta?: number; stamp?: any }) {
  const program = programs.value.find(p => p.id === data.candidateId);
  if (program) {
    if (typeof data.programVotes === 'number') {
      program.votes = data.programVotes;
    } else if (typeof data.delta === 'number') {
      program.votes += data.delta;
    }
    // 如果有印章信息，添加到列表触发动画
    if (data.stamp) {
      if (!program.stamps) program.stamps = [];
      program.stamps.push(data.stamp);
    }
  }
  // 更新总票数
  if (typeof data.totalVotes === 'number') {
    totalVotes.value = data.totalVotes;
  } else {
    totalVotes.value = programs.value.reduce((sum, p) => sum + p.votes, 0);
  }
}

onMounted(() => {
  const socket = displayStore.getSocket();
  if (socket) {
    socket.on(SOCKET_EVENTS.ADMIN_STATE_SYNC as any, handleStateSync);
    socket.on(SOCKET_EVENTS.VOTE_UPDATED as any, handleVoteUpdate);
    // 请求初始状态
    socket.emit(SOCKET_EVENTS.ADMIN_STATE_SYNC as any);
  }
});

onUnmounted(() => {
  const socket = displayStore.getSocket();
  if (socket) {
    socket.off(SOCKET_EVENTS.ADMIN_STATE_SYNC as any, handleStateSync);
    socket.off(SOCKET_EVENTS.VOTE_UPDATED as any, handleVoteUpdate);
  }
});
</script>

<template>
  <div class="live-voting-view">
    <!-- 头部信息栏 -->
    <header class="header">
      <button class="back-btn" @click="goBack">← 返回</button>
      <h1 class="title">实时投票</h1>
      <div class="header-right">
        <div class="vote-counter">
          <span class="counter-label">总票数</span>
          <span class="counter-value">{{ formattedVotes }}</span>
        </div>
        <div class="status">
          <span class="status-badge" :class="{ open: votingOpen }">
            {{ votingOpen ? '投票进行中' : '投票未开始' }}
          </span>
          <span class="online-count">{{ displayStore.onlineUsers }} 人在线</span>
          <span class="connection-dot" :class="{ connected: displayStore.isConnected }"></span>
        </div>
      </div>
    </header>

    <!-- 明信片网格 -->
    <main class="grid-container">
      <PostcardGrid
        ref="gridRef"
        :programs="programs"
        :awards="awards"
        :columns="4"
        :rows="2"
      />
    </main>
  </div>
</template>
<style lang="scss" scoped>
@use '../assets/styles/variables.scss' as *;

.live-voting-view {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  position: relative;
  overflow: hidden;
  background: radial-gradient(circle at center, #b91c1c 0%, #7f1d1d 100%);
  color: #fff;

  // Add a subtle paper texture overlay
  &::before {
    content: '';
    position: absolute;
    top: 0; left: 0; right: 0; bottom: 0;
    background-image: url("https://www.transparenttextures.com/patterns/pinstriped-suit.png");
    opacity: 0.1;
    pointer-events: none;
    z-index: 1;
  }
}

.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20px 60px;
  position: relative;
  z-index: 100;
  background: rgba(0, 0, 0, 0.2);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid rgba($color-gold, 0.2);
  box-shadow: 0 4px 30px rgba(0, 0, 0, 0.3);
  flex-wrap: wrap;
  gap: 20px;

  .back-btn {
    background: rgba(255, 255, 255, 0.1);
    border: 1px solid rgba($color-gold, 0.5);
    color: $color-gold;
    padding: 10px 24px;
    border-radius: 30px;
    cursor: pointer;
    font-size: 14px;
    transition: all $transition-fast;

    &:hover {
      background: rgba($color-gold, 0.2);
      transform: translateX(-4px);
    }
  }

  .title {
    font-size: 48px;
    font-family: 'SimSun', 'Songti SC', serif;
    font-weight: 800;
    color: #fff;
    letter-spacing: 12px;
    margin: 0;
    text-shadow: 0 4px 12px rgba(0, 0, 0, 0.5);
  }

  .header-right {
    display: flex;
    align-items: center;
    gap: 32px;
    flex-wrap: wrap;
  }

  .vote-counter {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    background: rgba(0, 0, 0, 0.3);
    padding: 10px 24px;
    border-radius: 12px;
    border: 1px solid rgba($color-gold, 0.3);
    box-shadow: inset 0 0 15px rgba($color-gold, 0.1);

    .counter-label {
      font-size: 12px;
      color: rgba(255, 255, 255, 0.6);
      margin-bottom: 4px;
      letter-spacing: 2px;
    }

    .counter-value {
      font-size: 36px;
      font-weight: bold;
      color: $color-gold;
      line-height: 1;
      font-family: 'Courier New', monospace;
      text-shadow: 0 0 12px rgba($color-gold, 0.5);
    }
  }

  .status {
    display: flex;
    align-items: center;
    gap: 16px;

    .status-badge {
      padding: 8px 20px;
      border-radius: 20px;
      font-size: 14px;
      font-weight: 600;
      background: rgba(255, 255, 255, 0.1);
      color: rgba(255, 255, 255, 0.8);
      border: 1px solid rgba(255, 255, 255, 0.2);

      &.open {
        background: rgba(74, 222, 128, 0.1);
        color: #4ade80;
        border-color: rgba(74, 222, 128, 0.4);
        box-shadow: 0 0 15px rgba(74, 222, 128, 0.1);
      }
    }

    .online-count {
      font-size: 14px;
      color: rgba(255, 255, 255, 0.7);
    }

    .connection-dot {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      background: #475569;

      &.connected {
        background: #4ade80;
        box-shadow: 0 0 10px #4ade80;
      }
    }
  }
}

.grid-container {
  flex: 1;
  overflow: visible;
  position: relative;
  z-index: 2;
}

// Responsive adjustments
@media (max-width: 1200px) {
  .header {
    padding: 20px 40px;
    .title { font-size: 36px; letter-spacing: 8px; }
  }
}

@media (max-width: 900px) {
  .header {
    padding: 16px 20px;
    justify-content: center;
    .title { width: 100%; text-align: center; margin-bottom: 10px; }
    .header-right { width: 100%; justify-content: space-between; }
  }
}
</style>
