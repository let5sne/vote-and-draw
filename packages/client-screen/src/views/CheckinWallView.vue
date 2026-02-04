<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { useSocketClient } from '../composables/useSocketClient';
import { useDisplayStore } from '../stores/display';
import { SOCKET_EVENTS } from '@gala/shared/constants';
import type { CheckinUser, ShakeUpdatePayload } from '@gala/shared/types';

const { getSocket, isConnected, connect } = useSocketClient();
const displayStore = useDisplayStore();

// 签到用户列表
const users = ref<CheckinUser[]>([]);
const isLoading = ref(true);

// 总摇动次数
const totalShakeCount = computed(() => {
  return users.value.reduce((sum, user) => sum + user.shakeCount, 0);
});

// 容器尺寸
const containerWidth = ref(1920);
const containerHeight = ref(1080);

// 泡泡位置缓存
const bubblePositions = ref<Map<string, { x: number; y: number; size: number }>>(new Map());

// 计算泡泡大小（基于摇动次数）
function calculateBubbleSize(shakeCount: number, maxShakeCount: number): number {
  const minSize = 60;
  const maxSize = 120;
  if (maxShakeCount === 0) return minSize;
  const ratio = Math.min(shakeCount / Math.max(maxShakeCount, 1), 1);
  return minSize + (maxSize - minSize) * Math.sqrt(ratio);
}

// 检查两个圆是否重叠
function circlesOverlap(
  x1: number, y1: number, r1: number,
  x2: number, y2: number, r2: number,
  padding: number = 10
): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const distance = Math.sqrt(dx * dx + dy * dy);
  return distance < r1 + r2 + padding;
}

// 计算泡泡位置（避免重叠，C位给摇动次数最高的）
function calculateBubblePositions() {
  const sorted = [...users.value].sort((a, b) => b.shakeCount - a.shakeCount);
  const maxShakeCount = sorted[0]?.shakeCount || 0;
  const positions = new Map<string, { x: number; y: number; size: number }>();
  const placed: Array<{ x: number; y: number; size: number }> = [];

  const centerX = containerWidth.value / 2;
  const centerY = containerHeight.value / 2;
  const padding = 80;

  sorted.forEach((user, index) => {
    const size = calculateBubbleSize(user.shakeCount, maxShakeCount);
    let x: number, y: number;
    let attempts = 0;
    const maxAttempts = 100;

    if (index === 0) {
      // C位：屏幕中心
      x = centerX;
      y = centerY;
    } else {
      // 螺旋布局
      const angle = index * 0.5;
      const radius = 100 + index * 30;
      x = centerX + Math.cos(angle) * radius;
      y = centerY + Math.sin(angle) * radius;

      // 避免重叠
      while (attempts < maxAttempts) {
        let overlaps = false;
        for (const p of placed) {
          if (circlesOverlap(x, y, size / 2, p.x, p.y, p.size / 2)) {
            overlaps = true;
            break;
          }
        }
        if (!overlaps) break;

        // 调整位置
        const newAngle = angle + (Math.random() - 0.5) * Math.PI;
        const newRadius = radius + (Math.random() - 0.5) * 100;
        x = centerX + Math.cos(newAngle) * newRadius;
        y = centerY + Math.sin(newAngle) * newRadius;
        attempts++;
      }
    }

    // 边界检查
    x = Math.max(size / 2 + padding, Math.min(containerWidth.value - size / 2 - padding, x));
    y = Math.max(size / 2 + padding, Math.min(containerHeight.value - size / 2 - padding, y));

    positions.set(user.id, { x, y, size });
    placed.push({ x, y, size });
  });

  bubblePositions.value = positions;
}

// 获取用户泡泡样式
function getBubbleStyle(user: CheckinUser) {
  const pos = bubblePositions.value.get(user.id);
  if (!pos) return {};

  return {
    left: `${pos.x}px`,
    top: `${pos.y}px`,
    width: `${pos.size}px`,
    height: `${pos.size}px`,
    transform: 'translate(-50%, -50%)',
  };
}

// 获取签到用户列表
async function fetchUsers() {
  try {
    const apiUrl = import.meta.env.VITE_API_URL || '';
    const res = await fetch(`${apiUrl}/api/checkin/users`);
    const data = await res.json();
    if (data.success) {
      users.value = data.data.users;
      calculateBubblePositions();
    }
  } catch (error) {
    console.error('Failed to fetch users:', error);
  } finally {
    isLoading.value = false;
  }
}

// 处理摇动更新
function handleShakeUpdate(data: ShakeUpdatePayload) {
  const index = users.value.findIndex(u => u.id === data.userId);
  if (index >= 0) {
    users.value[index].shakeCount = data.shakeCount;
    if (data.avatar) {
      users.value[index].avatar = data.avatar;
    }
  } else {
    users.value.push({
      id: data.userId,
      name: data.userName,
      avatar: data.avatar,
      shakeCount: data.shakeCount,
      checkinTime: Date.now(),
    });
  }
  calculateBubblePositions();
}

onMounted(() => {
  if (!isConnected.value) {
    connect();
  }
  fetchUsers();

  // 监听摇动更新
  const socket = getSocket();
  socket?.on(SOCKET_EVENTS.SHAKE_UPDATE as any, handleShakeUpdate);

  // 定期刷新
  const interval = setInterval(fetchUsers, 10000);
  onUnmounted(() => {
    clearInterval(interval);
    const s = getSocket();
    s?.off(SOCKET_EVENTS.SHAKE_UPDATE as any, handleShakeUpdate);
  });
});
</script>

<template>
  <div class="checkin-wall">
    <!-- 头部信息栏 -->
    <header class="header">
      <div class="stats">
        <span class="stat-item">
          <span class="stat-value">{{ users.length }}</span>
          <span class="stat-label">人已签到</span>
        </span>
        <span class="stat-item">
          <span class="stat-value">{{ totalShakeCount }}</span>
          <span class="stat-label">次摇动</span>
        </span>
      </div>
      <h1 class="title gold-text">{{ displayStore.eventTitle }}</h1>
      <div class="header-placeholder"></div>
    </header>

    <!-- 加载状态 -->
    <div v-if="isLoading" class="loading">
      <div class="loading-spinner"></div>
      <p>加载中...</p>
    </div>

    <!-- 空状态 -->
    <div v-else-if="users.length === 0" class="empty">
      <p class="empty-text">暂无签到用户</p>
      <p class="empty-hint">扫码登录后即可显示</p>
    </div>

    <!-- 泡泡容器 -->
    <div v-else class="bubbles-container">
      <TransitionGroup name="bubble">
        <div
          v-for="user in users"
          :key="user.id"
          class="bubble"
          :style="getBubbleStyle(user)"
        >
          <img
            v-if="user.avatar"
            :src="user.avatar"
            class="bubble-avatar"
            :alt="user.name"
          />
          <div v-else class="bubble-placeholder">
            {{ user.name.charAt(0) }}
          </div>
          <div class="bubble-info">
            <span class="bubble-name">{{ user.name }}</span>
            <span v-if="user.shakeCount > 0" class="bubble-count">
              {{ user.shakeCount }}
            </span>
          </div>
        </div>
      </TransitionGroup>
    </div>
  </div>
</template>

<style lang="scss" scoped>
@use '../assets/styles/variables.scss' as *;

.checkin-wall {
  width: 100vw;
  height: 100vh;
  position: relative;
  overflow: hidden;
  background: radial-gradient(circle at center, #b91c1c 0%, #7f1d1d 100%);

  // Paper texture overlay
  &::before {
    content: '';
    position: absolute;
    top: 0; left: 0; right: 0; bottom: 0;
    background-image: url("https://www.transparenttextures.com/patterns/pinstriped-suit.png");
    opacity: 0.1;
    pointer-events: none;
  }
}

.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 30px 60px;
  flex-shrink: 0;
  z-index: 10;

  .stats {
    display: flex;
    gap: 24px;
  }

  .title {
    font-size: 48px;
    font-weight: 800;
    letter-spacing: 4px;
    text-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
  }

  .header-placeholder {
    width: 140px; // Balance the stats section
  }
}

.stat-item {
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.stat-value {
  font-size: 36px;
  font-weight: 700;
  color: $color-gold;
}

.stat-label {
  font-size: 18px;
  color: rgba(255, 255, 255, 0.7);
}

// Loading & Empty states
.loading,
.empty {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  z-index: 5;
  color: rgba(255, 255, 255, 0.7);
}

.loading-spinner {
  width: 48px;
  height: 48px;
  border: 4px solid rgba(255, 255, 255, 0.2);
  border-top-color: $color-gold;
  border-radius: 50%;
  animation: spin 1s linear infinite;
  margin-bottom: 16px;
}

.empty-text {
  font-size: 24px;
  margin-bottom: 8px;
}

.empty-hint {
  font-size: 16px;
  color: rgba(255, 255, 255, 0.5);
}

// Bubbles container
.bubbles-container {
  position: absolute;
  inset: 0;
  z-index: 5;
}

.bubble {
  position: absolute;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  transition: all 0.5s ease-out;
}

.bubble-avatar,
.bubble-placeholder {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  object-fit: cover;
  border: 3px solid $color-gold;
  box-shadow: 0 0 20px rgba($color-gold, 0.3);
}

.bubble-placeholder {
  background: linear-gradient(135deg, #2d1515 0%, #1a0a0a 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
  font-weight: 700;
  color: $color-gold;
}

.bubble-info {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  margin-top: 8px;
}

.bubble-name {
  font-size: 14px;
  color: rgba(255, 255, 255, 0.9);
  white-space: nowrap;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.5);
}

.bubble-count {
  font-size: 12px;
  color: $color-gold;
  font-weight: 600;
}

// Animations
.bubble-enter-active {
  transition: all 0.5s ease-out;
}

.bubble-leave-active {
  transition: all 0.3s ease-in;
}

.bubble-enter-from {
  opacity: 0;
  transform: translate(-50%, -50%) scale(0);
}

.bubble-leave-to {
  opacity: 0;
  transform: translate(-50%, -50%) scale(0);
}

@keyframes spin {
  to { transform: rotate(360deg); }
}
</style>
