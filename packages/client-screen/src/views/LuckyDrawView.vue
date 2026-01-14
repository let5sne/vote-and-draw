<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import { useDisplayStore } from '../stores/display';

const router = useRouter();
const displayStore = useDisplayStore();

// Draw state
const isSpinning = ref(false);
const spinningNames = ref<string[]>([]);
const winner = ref<{ name: string; department: string } | null>(null);

// Mock participants for demo
const mockParticipants = [
  { name: '张三', department: '技术部' },
  { name: '李四', department: '产品部' },
  { name: '王五', department: '设计部' },
  { name: '赵六', department: '市场部' },
  { name: '钱七', department: '运营部' },
  { name: '孙八', department: '人事部' },
  { name: '周九', department: '财务部' },
  { name: '吴十', department: '销售部' },
];

let spinInterval: ReturnType<typeof setInterval> | null = null;

function startDraw() {
  if (isSpinning.value) return;

  isSpinning.value = true;
  winner.value = null;

  // Start spinning animation
  let speed = 50;
  let index = 0;

  spinInterval = setInterval(() => {
    spinningNames.value = [
      mockParticipants[(index) % mockParticipants.length].name,
      mockParticipants[(index + 1) % mockParticipants.length].name,
      mockParticipants[(index + 2) % mockParticipants.length].name,
    ];
    index++;
  }, speed);

  // Slow down and stop after 5 seconds
  setTimeout(() => {
    slowDownAndStop();
  }, 5000);
}

function slowDownAndStop() {
  if (spinInterval) {
    clearInterval(spinInterval);
  }

  // Pick random winner
  const winnerIndex = Math.floor(Math.random() * mockParticipants.length);
  winner.value = mockParticipants[winnerIndex];
  isSpinning.value = false;
  spinningNames.value = [];
}

function goBack() {
  router.push('/');
}

onUnmounted(() => {
  if (spinInterval) {
    clearInterval(spinInterval);
  }
});
</script>

<template>
  <div class="lucky-draw-view">
    <!-- Header -->
    <header class="header">
      <button class="back-btn" @click="goBack">← 返回</button>
      <h1 class="title gold-text">幸运抽奖</h1>
      <div class="online">{{ displayStore.onlineUsers }} 人在线</div>
    </header>

    <!-- Main draw area -->
    <main class="draw-area">
      <!-- Prize display -->
      <div class="prize-section">
        <div class="prize-badge">
          <span class="level">特等奖</span>
          <span class="name">iPhone 16 Pro Max</span>
        </div>
      </div>

      <!-- Spinning names -->
      <div class="spin-section">
        <div v-if="isSpinning" class="spinning-names">
          <div v-for="(name, i) in spinningNames" :key="i" class="name-item">
            {{ name }}
          </div>
        </div>

        <!-- Winner display -->
        <div v-else-if="winner" class="winner-display">
          <div class="winner-card">
            <div class="avatar">🎉</div>
            <div class="info">
              <h2 class="name gold-text">{{ winner.name }}</h2>
              <p class="department">{{ winner.department }}</p>
            </div>
          </div>
          <p class="congrats">恭喜中奖！</p>
        </div>

        <!-- Idle state -->
        <div v-else class="idle-state">
          <p>点击下方按钮开始抽奖</p>
        </div>
      </div>

      <!-- Draw button -->
      <div class="action-section">
        <button
          class="draw-btn"
          :class="{ spinning: isSpinning }"
          :disabled="isSpinning"
          @click="startDraw"
        >
          {{ isSpinning ? '抽奖中...' : '开始抽奖' }}
        </button>
      </div>
    </main>
  </div>
</template>

<style lang="scss" scoped>
@import '../assets/styles/variables.scss';

.lucky-draw-view {
  width: 100%;
  height: 100%;
  background: $color-bg-gradient;
  display: flex;
  flex-direction: column;
}

.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 30px 50px;

  .back-btn {
    background: none;
    border: 1px solid $color-gold;
    color: $color-gold;
    padding: 10px 20px;
    border-radius: 8px;
    cursor: pointer;
    font-size: 16px;
    transition: all $transition-fast;

    &:hover {
      background: rgba($color-gold, 0.1);
    }
  }

  .title {
    font-size: 48px;
    font-weight: bold;
  }

  .online {
    color: $color-text-muted;
    font-size: 18px;
  }
}

.draw-area {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  padding: 50px;
}

.prize-section {
  margin-bottom: 60px;

  .prize-badge {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 30px 60px;
    border: 2px solid $color-gold;
    border-radius: 16px;
    background: rgba($color-gold, 0.1);

    .level {
      font-size: 24px;
      color: $color-gold;
      margin-bottom: 10px;
    }

    .name {
      font-size: 36px;
      color: $color-text-light;
      font-weight: bold;
    }
  }
}

.spin-section {
  min-height: 300px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  margin-bottom: 60px;

  .spinning-names {
    display: flex;
    flex-direction: column;
    gap: 20px;

    .name-item {
      font-size: 72px;
      color: $color-text-light;
      text-align: center;
      animation: flash 0.1s infinite;

      &:nth-child(2) {
        font-size: 96px;
        color: $color-gold;
        text-shadow: $glow-gold;
      }
    }
  }

  .winner-display {
    text-align: center;

    .winner-card {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 20px;
      padding: 40px 80px;
      border: 3px solid $color-gold;
      border-radius: 20px;
      background: rgba($color-gold, 0.1);
      animation: scale-pulse 1s ease-in-out infinite;

      .avatar {
        font-size: 80px;
      }

      .name {
        font-size: 64px;
        font-weight: bold;
      }

      .department {
        font-size: 24px;
        color: $color-text-muted;
      }
    }

    .congrats {
      margin-top: 30px;
      font-size: 36px;
      color: $color-primary-light;
      text-shadow: $glow-red;
    }
  }

  .idle-state {
    font-size: 24px;
    color: $color-text-muted;
  }
}

.action-section {
  .draw-btn {
    padding: 20px 80px;
    font-size: 32px;
    font-weight: bold;
    color: $color-text-light;
    background: linear-gradient(135deg, $color-primary-light 0%, $color-primary 100%);
    border: none;
    border-radius: 50px;
    cursor: pointer;
    transition: all $transition-normal;
    box-shadow: $glow-red;

    &:hover:not(:disabled) {
      transform: scale(1.05);
    }

    &:disabled {
      opacity: 0.7;
      cursor: not-allowed;
    }

    &.spinning {
      animation: glow-pulse 0.5s infinite;
    }
  }
}

@keyframes flash {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.7; }
}

@keyframes scale-pulse {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.02); }
}

@keyframes glow-pulse {
  0%, 100% { box-shadow: $glow-red; }
  50% { box-shadow: 0 0 40px rgba($color-primary, 0.8), 0 0 80px rgba($color-primary, 0.5); }
}
</style>
