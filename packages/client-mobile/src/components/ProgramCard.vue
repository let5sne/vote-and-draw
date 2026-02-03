<script setup lang="ts">
import { computed, ref } from 'vue';
import { useVotingStore } from '../stores/voting';
import { useConnectionStore } from '../stores/connection';
import stampImage from '../assets/images/stamp-horse-2026.png';
import Postmark from './Postmark.vue';

interface Props {
  programId: string;
  programName: string;
  teamName?: string;
  performer?: string;
  remark?: string;
  coverImage?: string;
  index?: number;
  status?: 'pending' | 'voting' | 'completed';
  isCurrent?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  index: 0,
  status: 'pending',
  isCurrent: false,
});

const votingStore = useVotingStore();
const connectionStore = useConnectionStore();

// Animation states
const isStamping = ref(false);
const stampPhase = ref<'idle' | 'approach' | 'impact' | 'release'>('idle');

// 检查是否已为此节目投票（任何奖项）
const votedAward = computed(() => votingStore.getProgramAward(props.programId));
const hasVoted = computed(() => votedAward.value !== null);

// 是否可以投票
const canVote = computed(() => {
  const check = votingStore.canVoteForProgram(props.programId);
  return check.allowed;
});

// 是否可以接收投票（需要已选中奖项且未投过）
const canReceiveVote = computed(() => {
  return votingStore.isAwardSelected && canVote.value && !hasVoted.value;
});

// Get voting status message
const votingStatusLabel = computed(() => {
  switch (props.status) {
    case 'voting': return '投票中';
    case 'completed': return '已结束';
    default: return '待投票';
  }
});

// 节目编号（邮编孔样式）
const programNumber = computed(() => {
  const num = props.index + 1;
  return num.toString().padStart(2, '0');
});

// From 显示：根据数据动态显示
const fromDisplay = computed(() => {
  const team = props.teamName?.trim();
  const performer = props.performer?.trim();

  if (team && performer) {
    return `${team}·${performer}`;
  }
  if (performer) {
    return performer;
  }
  if (team) {
    return team;
  }
  return '表演者';
});

// 当前选中奖项的备注（用于移动端引导）
const selectedAwardRemark = computed(() => {
  return votingStore.selectedAward?.remark || props.remark || 'With all our passion';
});

// Stagger delay for entrance animation
const entranceDelay = computed(() => `${props.index * 100}ms`);

async function handleCardClick() {
  // 需要先选择奖项
  if (!votingStore.isAwardSelected) {
    return;
  }
  if (hasVoted.value) return;
  if (!canVote.value) return;

  isStamping.value = true;

  // Phase 1: Approach (0-100ms)
  stampPhase.value = 'approach';
  await delay(100);

  // Phase 2: Impact (100-150ms)
  stampPhase.value = 'impact';
  if (navigator.vibrate) {
    navigator.vibrate(40);
  }
  await delay(50);

  // Phase 3: Release (150-300ms)
  stampPhase.value = 'release';

  // Cast vote
  await votingStore.castVote(props.programId);

  await delay(150);

  // Reset
  isStamping.value = false;
  stampPhase.value = 'idle';
}

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}
</script>

<template>
  <div
    class="postcard"
    :class="{
      'has-voted': hasVoted,
      'can-vote': canReceiveVote,
      'is-stamping': isStamping,
      'is-current': isCurrent,
      'is-disabled': !canVote && !hasVoted,
    }"
    :style="{ '--entrance-delay': entranceDelay }"
    @click="handleCardClick"
  >
    <!-- Status Badge -->
    <div v-if="status !== 'pending'" class="status-badge" :class="status">
      {{ votingStatusLabel }}
    </div>

    <!-- Paper Texture Background -->
    <div class="paper-texture">
      <!-- Top Row: Zip codes left, Stamp right -->
      <div class="top-row">
        <div class="zip-codes">
          <div v-for="(code, idx) in ['2', '0', '2', '6', '0', (index + 1).toString()]" :key="idx" class="zip-box">
            {{ code }}
          </div>
        </div>
        <div class="stamp-box">
          <img :src="stampImage" alt="邮票" class="stamp-image" />
        </div>
      </div>

      <!-- Main Content Area -->
      <div class="main-content">
        <!-- Program Info (Title & Remark) -->
        <div class="program-info">
          <h2 class="program-name">{{ programName }}</h2>
          <div class="remark-box">
            <p class="remark-text">{{ selectedAwardRemark }}</p>
          </div>
        </div>

        <!-- Address Area (Bottom Right) -->
        <div class="address-area">
          <div class="address-line">
            <span class="label">寄：</span>
            <span class="handwritten">{{ fromDisplay }}</span>
          </div>
          <div class="address-line">
            <span class="label">收：</span>
            <span class="handwritten">2026 全体家人</span>
          </div>
        </div>
      </div>

      <!-- Voted Overlay -->
      <div v-if="hasVoted && votedAward" class="voted-overlay">
        <div class="voted-postmark-round">
          <Postmark
            :award-name="votedAward.name"
            :award-icon-key="votedAward.id"
            :user-name="connectionStore.userName || '访客'"
            color="red"
          />
        </div>
      </div>
    </div>

    <!-- Stamping Animation Overlay -->
    <Transition name="stamp-tool">
      <div v-if="isStamping && votingStore.selectedAward" class="stamp-tool-overlay">
        <div
          class="stamp-tool"
          :class="[`phase-${stampPhase}`]"
        >
          <div class="tool-handle">
            <div class="handle-top"></div>
            <div class="handle-body"></div>
          </div>
          <div class="tool-base">
            <div class="base-plate"></div>
            <div class="base-relief">{{ votingStore.selectedAward.icon }}</div>
          </div>
          
          <div v-if="stampPhase === 'impact' || stampPhase === 'release'" class="impact-effects">
            <div v-for="i in 12" :key="i" class="gold-dust"></div>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style lang="scss" scoped>
@use 'sass:math';
@use 'sass:color';
@use '../assets/styles/variables.scss' as *;

$paper-cream: #FDFBF7;
$ink-blue: #000080;
$ink-red: #c41e3a;

.postcard {
  position: relative;
  width: 100%;
  background-color: $paper-cream;
  border-radius: 4px;
  overflow: hidden;
  box-shadow: 0 4px 15px rgba(0, 0, 0, 0.1);
  transition: transform 0.2s ease, box-shadow 0.2s ease;
  margin-bottom: 20px;
  border: 1px solid #e0d8c0;

  &.can-vote {
    box-shadow: 0 4px 20px rgba($color-gold, 0.3), 0 0 0 2px rgba($color-gold, 0.4);
    animation: pulse-glow 2s infinite;
  }

  &.is-current {
    box-shadow: 0 4px 25px rgba($color-gold, 0.4), 0 0 0 3px $color-gold;
  }
}

.paper-texture {
  padding: 16px;
  position: relative;
  min-height: 180px;
  background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.05'/%3E%3C/svg%3E");
}

/* Top Row: Zip + Stamp */
.top-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 15px;
}

.zip-codes {
  display: flex;
  gap: 4px;
}

.zip-box {
  width: 20px;
  height: 24px;
  border: 1.5px solid $ink-red;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: 'Courier New', monospace;
  font-size: 13px;
  font-weight: bold;
  color: #333;
  background: #fff;
}

.stamp-box {
  width: 50px;
  height: 50px;
  border: 1px solid #ddd;
  padding: 2px;
  background: #fff;
}

.stamp-image {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

/* Main Content: Left Info, Right Address */
.main-content {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
}

.program-info {
  flex: 1;
  padding-right: 20px;
}

.program-name {
  font-family: 'SimSun', 'Songti SC', 'STSong', serif;
  font-size: 24px;
  font-weight: bold;
  color: $ink-red;
  margin-bottom: 10px;
  letter-spacing: 2px;
}

.remark-box {
  border: 1px solid #dcdcdc;
  padding: 8px 12px;
  background: rgba(255, 255, 255, 0.5);
  display: inline-block;
  max-width: 180px;
}

.remark-text {
  font-size: 11px;
  color: #666;
  font-style: italic;
  margin: 0;
  line-height: 1.4;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.address-area {
  min-width: 130px;
  padding-bottom: 5px;
}

.address-line {
  display: flex;
  align-items: baseline;
  gap: 4px;
  border-bottom: 1px dotted #ccc;
  margin-bottom: 8px;
  padding-bottom: 2px;

  .label {
    font-size: 11px;
    color: #888;
    min-width: 20px;
  }

  .handwritten {
    font-family: 'Ma Shan Zheng', 'Kaiti', 'STKaiti', cursive;
    font-size: 13px;
    color: $ink-blue;
    flex: 1;
  }
}

/* Overlay for voted status */
.voted-overlay {
  position: absolute;
  inset: 0;
  background: rgba(255, 255, 255, 0.1);
  pointer-events: none;
  z-index: 10;
}

.voted-postmark-round {
  position: absolute;
  top: 8px;
  right: 52px;
  transform: rotate(-12deg);
}

.voted-postmark-round :deep(.postmark) {
  width: 104px;
  height: 104px;
  --postmark-top-size: 12px;
  --postmark-date-size: 10px;
  --postmark-bottom-size: 11px;
}


/* Animation badge */
.status-badge {
  position: absolute;
  top: 0;
  left: 50%;
  transform: translateX(-50%);
  padding: 2px 10px;
  font-size: 10px;
  font-weight: bold;
  border-radius: 0 0 6px 6px;
  z-index: 20;

  &.voting { background: $color-gold; color: #000; }
  &.completed { background: #666; color: #fff; }
}

/* Stamp Tool - same as before but ensured it fits */
.stamp-tool-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  z-index: 100;
}

.stamp-tool {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  transition: all 0.15s cubic-bezier(0.18, 0.89, 0.32, 1.28);
}

.tool-handle {
  display: flex;
  flex-direction: column;
  align-items: center;
  .handle-top { width: 16px; height: 8px; background: #4a342e; border-radius: 50% / 100% 100% 0 0; }
  .handle-body { width: 20px; height: 35px; background: linear-gradient(90deg, #5d4037 0%, #8d6e63 50%, #5d4037 100%); border-radius: 2px 2px 4px 4px; }
}

.tool-base {
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-top: -2px;
  .base-plate { width: 44px; height: 10px; background: linear-gradient(90deg, #aa8a31 0%, #f0c239 50%, #aa8a31 100%); border-radius: 4px; }
  .base-relief { width: 40px; height: 40px; background: $ink-red; border-radius: 2px; display: flex; align-items: center; justify-content: center; font-size: 24px; color: #fff; }
}

.phase-approach { transform: scale(1.4) translateY(-80px) rotate(-10deg); opacity: 0.8; }
.phase-impact { transform: scale(0.9) translateY(0) rotate(0); opacity: 1; }
.phase-release { transform: scale(1.1) translateY(-100px) rotate(5deg); opacity: 0; }

@keyframes pulse-glow {
  0%, 100% { box-shadow: 0 4px 15px rgba(0,0,0,0.1), 0 0 0 1px rgba($color-gold, 0.2); }
  50% { box-shadow: 0 4px 25px rgba($color-gold, 0.3), 0 0 0 3px rgba($color-gold, 0.4); }
}

.gold-dust {
  position: absolute;
  width: 3px;
  height: 3px;
  background: $color-gold;
  border-radius: 50%;
  filter: blur(0.5px);
  animation: dust-fly 0.6s ease-out forwards;

  @for $i from 1 through 12 {
    &:nth-child(#{$i}) {
      $angle: $i * 30deg;
      $dist: 25px + random(25);
      --tx: #{math.cos($angle) * $dist};
      --ty: #{math.sin($angle) * $dist};
      animation-delay: random(40) * 1ms;
    }
  }
}

@keyframes dust-fly {
  0% { transform: translate(0, 0) scale(1.5); opacity: 1; }
  100% { transform: translate(var(--tx), var(--ty)) scale(0); opacity: 0; }
}

.stamp-tool-enter-active, .stamp-tool-leave-active { transition: opacity 0.2s; }
.stamp-tool-enter-from, .stamp-tool-leave-to { opacity: 0; }
</style>
