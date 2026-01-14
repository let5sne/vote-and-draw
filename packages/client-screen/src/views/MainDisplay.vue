<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { useDisplayStore } from '../stores/display';

const router = useRouter();
const displayStore = useDisplayStore();

const currentTime = ref(new Date().toLocaleTimeString('zh-CN'));

// Update time every second
onMounted(() => {
  setInterval(() => {
    currentTime.value = new Date().toLocaleTimeString('zh-CN');
  }, 1000);
});

function goToDraw() {
  router.push('/draw');
}

function goToResults() {
  router.push('/results');
}
</script>

<template>
  <div class="main-display">
    <!-- Background particles will be added via Pixi.js -->
    <div class="background-overlay"></div>

    <!-- Header -->
    <header class="header">
      <div class="logo">
        <span class="year gold-text">2026</span>
        <span class="title">年会盛典</span>
      </div>
      <div class="status">
        <span class="online-count">
          <span class="dot"></span>
          {{ displayStore.onlineUsers }} 人在线
        </span>
        <span class="time">{{ currentTime }}</span>
      </div>
    </header>

    <!-- Main content -->
    <main class="content">
      <div class="welcome-section">
        <h1 class="main-title">
          <span class="gold-text">马到成功</span>
        </h1>
        <p class="subtitle">2026 年度盛典</p>
      </div>

      <!-- Action buttons -->
      <div class="actions">
        <button class="action-btn draw-btn" @click="goToDraw">
          <span class="icon">🎁</span>
          <span class="text">幸运抽奖</span>
        </button>
        <button class="action-btn results-btn" @click="goToResults">
          <span class="icon">📊</span>
          <span class="text">投票结果</span>
        </button>
      </div>
    </main>

    <!-- Decorative elements -->
    <div class="decoration left-lantern"></div>
    <div class="decoration right-lantern"></div>
  </div>
</template>

<style lang="scss" scoped>
@import '../assets/styles/variables.scss';

.main-display {
  width: 100%;
  height: 100%;
  background: $color-bg-gradient;
  position: relative;
  display: flex;
  flex-direction: column;
}

.background-overlay {
  position: absolute;
  inset: 0;
  background: radial-gradient(ellipse at center, transparent 0%, rgba(0, 0, 0, 0.5) 100%);
  pointer-events: none;
}

.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 30px 50px;
  position: relative;
  z-index: 10;

  .logo {
    display: flex;
    align-items: baseline;
    gap: 16px;

    .year {
      font-size: 48px;
      font-weight: bold;
    }

    .title {
      font-size: 24px;
      color: $color-text-light;
      letter-spacing: 4px;
    }
  }

  .status {
    display: flex;
    align-items: center;
    gap: 30px;
    font-size: 18px;
    color: $color-text-muted;

    .online-count {
      display: flex;
      align-items: center;
      gap: 8px;

      .dot {
        width: 10px;
        height: 10px;
        background: #52c41a;
        border-radius: 50%;
        animation: pulse 2s infinite;
      }
    }
  }
}

.content {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  position: relative;
  z-index: 10;
}

.welcome-section {
  text-align: center;
  margin-bottom: 80px;

  .main-title {
    font-size: 120px;
    font-weight: bold;
    margin-bottom: 20px;
    text-shadow: $glow-gold;
  }

  .subtitle {
    font-size: 36px;
    color: $color-text-muted;
    letter-spacing: 8px;
  }
}

.actions {
  display: flex;
  gap: 60px;

  .action-btn {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 16px;
    padding: 40px 60px;
    border: 2px solid $color-gold;
    border-radius: 20px;
    background: rgba($color-gold, 0.1);
    cursor: pointer;
    transition: all $transition-normal;

    &:hover {
      background: rgba($color-gold, 0.2);
      transform: translateY(-5px);
      box-shadow: $glow-gold;
    }

    .icon {
      font-size: 64px;
    }

    .text {
      font-size: 24px;
      color: $color-gold;
      letter-spacing: 4px;
    }
  }

  .draw-btn {
    border-color: $color-primary;
    background: rgba($color-primary, 0.1);

    &:hover {
      background: rgba($color-primary, 0.2);
      box-shadow: $glow-red;
    }

    .text {
      color: $color-primary-light;
    }
  }
}

.decoration {
  position: absolute;
  width: 80px;
  height: 120px;
  background: linear-gradient(180deg, $color-primary 0%, $color-primary-dark 100%);
  border-radius: 50% 50% 45% 45%;
  opacity: 0.6;

  &.left-lantern {
    top: 100px;
    left: 50px;
    animation: float 4s ease-in-out infinite;
  }

  &.right-lantern {
    top: 100px;
    right: 50px;
    animation: float 4s ease-in-out infinite 1s;
  }
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.5; }
}

@keyframes float {
  0%, 100% { transform: translateY(0) rotate(-3deg); }
  50% { transform: translateY(-15px) rotate(3deg); }
}
</style>
