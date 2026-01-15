<script setup lang="ts">
import { ref, onMounted, onUnmounted, nextTick } from 'vue';
import { useRouter } from 'vue-router';
import { useSocketClient, type VoteEvent } from '../composables/useSocketClient';
import { VoteParticleSystem, type ProgramTarget } from '../pixi/VoteParticleSystem';

const router = useRouter();
const { isConnected, onlineUsers, onVoteUpdate } = useSocketClient();

// Pixi canvas ref
const canvasRef = ref<HTMLCanvasElement | null>(null);
let particleSystem: VoteParticleSystem | null = null;

// Programs data (would come from API in production)
const programs = ref([
  { id: 'p1', name: '龙腾四海', team: '市场部', votes: 0 },
  { id: 'p2', name: '金马奔腾', team: '技术部', votes: 0 },
  { id: 'p3', name: '春风得意', team: '人力资源部', votes: 0 },
  { id: 'p4', name: '鸿运当头', team: '财务部', votes: 0 },
  { id: 'p5', name: '马到成功', team: '运营部', votes: 0 },
  { id: 'p6', name: '一马当先', team: '产品部', votes: 0 },
  { id: 'p7', name: '万马奔腾', team: '设计部', votes: 0 },
  { id: 'p8', name: '龙马精神', team: '销售部', votes: 0 },
]);

// Program card refs for position tracking
const programRefs = ref<Map<string, HTMLElement>>(new Map());

// Unsubscribe function
let unsubscribeVote: (() => void) | null = null;

function goBack() {
  router.push('/');
}

function setProgramRef(id: string, el: HTMLElement | null) {
  if (el) {
    programRefs.value.set(id, el);
  }
}

function updateTargetPositions() {
  if (!particleSystem) return;

  programRefs.value.forEach((el, id) => {
    const rect = el.getBoundingClientRect();
    const target: ProgramTarget = {
      id,
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
      name: programs.value.find(p => p.id === id)?.name || '',
    };
    particleSystem!.registerTarget(target);
  });
}

function handleVoteUpdate(event: VoteEvent) {
  // Update vote count
  const program = programs.value.find(p => p.id === event.candidateId);
  if (program) {
    program.votes = event.totalVotes;
  }

  // Spawn particle effect
  if (particleSystem) {
    particleSystem.spawnVoteParticle(event.candidateId);
  }
}

// Demo: simulate votes for testing
function simulateVote() {
  const randomProgram = programs.value[Math.floor(Math.random() * programs.value.length)];
  randomProgram.votes++;

  if (particleSystem) {
    particleSystem.spawnVoteParticle(randomProgram.id);
  }
}

onMounted(async () => {
  await nextTick();

  // Initialize particle system
  if (canvasRef.value) {
    particleSystem = new VoteParticleSystem();
    await particleSystem.init(canvasRef.value);

    // Register initial targets after DOM is ready
    setTimeout(() => {
      updateTargetPositions();
    }, 100);
  }

  // Subscribe to vote updates
  unsubscribeVote = onVoteUpdate(handleVoteUpdate);

  // Handle window resize
  window.addEventListener('resize', updateTargetPositions);
});

onUnmounted(() => {
  if (particleSystem) {
    particleSystem.destroy();
    particleSystem = null;
  }

  if (unsubscribeVote) {
    unsubscribeVote();
  }

  window.removeEventListener('resize', updateTargetPositions);
});
</script>

<template>
  <div class="live-voting-view">
    <!-- Pixi Canvas (full screen, behind content) -->
    <canvas ref="canvasRef" class="particle-canvas"></canvas>

    <!-- Header -->
    <header class="header">
      <button class="back-btn" @click="goBack">← 返回</button>
      <h1 class="title gold-text">实时投票</h1>
      <div class="status">
        <span class="online-count">{{ onlineUsers }} 人在线</span>
        <span class="connection-dot" :class="{ connected: isConnected }"></span>
      </div>
    </header>

    <!-- Programs Grid -->
    <main class="programs-grid">
      <div
        v-for="program in programs"
        :key="program.id"
        :ref="(el) => setProgramRef(program.id, el as HTMLElement)"
        class="program-card"
        :class="{ 'has-votes': program.votes > 0 }"
      >
        <div class="card-glow"></div>
        <div class="card-content">
          <h2 class="program-name">{{ program.name }}</h2>
          <p class="team-name">{{ program.team }}</p>
          <div class="vote-indicator">
            <div class="heat-bar">
              <div
                class="heat-fill"
                :style="{ width: Math.min(100, program.votes * 5) + '%' }"
              ></div>
            </div>
          </div>
        </div>
      </div>
    </main>

    <!-- Demo Controls (remove in production) -->
    <div class="demo-controls">
      <button class="demo-btn" @click="simulateVote">
        模拟投票 (测试)
      </button>
    </div>
  </div>
</template>

<style lang="scss" scoped>
@use '../assets/styles/variables.scss' as *;

.live-voting-view {
  width: 100%;
  height: 100%;
  background: $color-bg-gradient;
  display: flex;
  flex-direction: column;
  position: relative;
  overflow: hidden;
}

.particle-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 10;
}

.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 30px 50px;
  position: relative;
  z-index: 20;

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

  .status {
    display: flex;
    align-items: center;
    gap: 12px;

    .online-count {
      color: $color-text-muted;
      font-size: 18px;
    }

    .connection-dot {
      width: 12px;
      height: 12px;
      border-radius: 50%;
      background: #666;
      transition: background 0.3s;

      &.connected {
        background: #4ade80;
        box-shadow: 0 0 10px rgba(74, 222, 128, 0.5);
      }
    }
  }
}

.programs-grid {
  flex: 1;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 30px;
  padding: 40px 50px;
  position: relative;
  z-index: 5;
}

.program-card {
  position: relative;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba($color-gold, 0.2);
  border-radius: 16px;
  padding: 30px;
  transition: all 0.3s ease;

  &:hover {
    border-color: rgba($color-gold, 0.4);
    transform: translateY(-4px);
  }

  &.has-votes {
    border-color: rgba($color-gold, 0.5);

    .card-glow {
      opacity: 0.3;
    }
  }

  .card-glow {
    position: absolute;
    inset: -20px;
    background: radial-gradient(
      circle at center,
      rgba($color-gold, 0.3) 0%,
      transparent 70%
    );
    opacity: 0;
    transition: opacity 0.5s ease;
    pointer-events: none;
    z-index: -1;
  }

  .card-content {
    position: relative;
    z-index: 1;
  }

  .program-name {
    font-size: 28px;
    font-weight: bold;
    color: $color-text-light;
    margin-bottom: 8px;
    font-family: 'Noto Serif SC', serif;
  }

  .team-name {
    font-size: 16px;
    color: $color-text-muted;
    margin-bottom: 20px;
  }

  .vote-indicator {
    .heat-bar {
      height: 8px;
      background: rgba(255, 255, 255, 0.1);
      border-radius: 4px;
      overflow: hidden;

      .heat-fill {
        height: 100%;
        background: linear-gradient(90deg, $color-gold-dark, $color-gold);
        border-radius: 4px;
        transition: width 0.5s ease;
        box-shadow: 0 0 10px rgba($color-gold, 0.5);
      }
    }
  }
}

.demo-controls {
  position: fixed;
  bottom: 30px;
  right: 30px;
  z-index: 100;

  .demo-btn {
    padding: 12px 24px;
    font-size: 16px;
    color: $color-text-light;
    background: rgba($color-primary, 0.8);
    border: 1px solid $color-primary-light;
    border-radius: 8px;
    cursor: pointer;
    transition: all 0.2s;

    &:hover {
      background: $color-primary;
      transform: scale(1.05);
    }
  }
}
</style>
