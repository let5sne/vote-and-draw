<script setup lang="ts">
import { computed, ref } from 'vue';
import type { VoteStamp } from '@gala/shared/types';
import stampImage from '../assets/images/stamp-horse-2026.png';
import Postmark from './Postmark.vue';

// 票据类型名称映射
const TICKET_TYPE_NAMES: Record<string, string> = {
  creative: '最佳创意',
  visual: '最佳视觉',
  atmosphere: '最佳氛围',
  performance: '最佳表演',
  teamwork: '最佳团队',
  popularity: '最受欢迎',
  potential: '最具潜力',
};

export interface Props {
  id: string;
  name: string;
  teamName: string;
  performer?: string;  // 表演者
  remark?: string;     // 节目备注
  order: number;
  votes: number;
  stamps?: VoteStamp[];
}

const props = withDefaults(defineProps<Props>(), {
  remark: 'With all our passion',
  stamps: () => [],
});

// 寄处显示：部门·表演者
const senderDisplay = computed(() => {
  if (props.performer) {
    return `${props.teamName}·${props.performer}`;
  }
  return props.teamName;
});

// Generate zip code display: 2|0|2|6|0|[order]
const zipCodes = computed(() => {
  const orderStr = String(props.order).padStart(1, '0');
  return ['2', '0', '2', '6', '0', orderStr];
});

// Limit displayed stamps to avoid overcrowding
const displayedStamps = computed(() => {
  return props.stamps?.slice(-12) || []; // Show last 12 stamps max
});

// Random position for new stamps (avoiding center content area)
function getStampStyle(stamp: VoteStamp) {
  const isNew = Date.now() - stamp.timestamp < 1000;
  
  // For fly-in animation
  const flyX = (Math.random() - 0.5) * 1000; // -500 to 500
  const flyY = (Math.random() - 0.5) * 1000;
  const flyRotate = (Math.random() - 0.5) * 180;
  
  return {
    left: `${stamp.x}%`,
    top: `${stamp.y}%`,
    transform: isNew ? undefined : `translate(-50%, -50%) rotate(${stamp.rotation}deg)`,
    '--fly-x': `${flyX}px`,
    '--fly-y': `${flyY}px`,
    '--fly-rotate': `${flyRotate}deg`,
  };
}

// Stamp target ref for particle animation
const stampTargetRef = ref<HTMLElement | null>(null);

// Award name mapping for stamps
const awardNames: Record<string, string> = {
  creative: '最佳创意奖',
  visual: '最佳视觉奖',
  atmosphere: '最佳气氛奖',
  performance: '最佳表演奖',
  teamwork: '最佳团队奖',
  popularity: '最受欢迎奖',
  potential: '最具潜力奖',
};

function getAwardName(type: string) {
  return awardNames[type] || '优秀节目奖';
}

defineExpose({
  stampTargetRef,
});
</script>

<template>
  <div class="postcard">
    <!-- Accumulated Stamps Layer (on top) -->
    <div class="stamps-layer">
      <div
        v-for="stamp in displayedStamps"
        :key="stamp.id"
        class="postmark-wrapper"
        :class="{ 'is-new': Date.now() - stamp.timestamp < 1000 }"
        :style="getStampStyle(stamp)"
      >
        <Postmark
          :award-name="getAwardName(stamp.ticketType)"
          :user-name="stamp.userName"
          color="red"
        />
      </div>
    </div>

    <!-- Top Row: Zip codes left, Stamp right -->
    <div class="top-row">
      <div class="zip-codes">
        <div v-for="(code, idx) in zipCodes" :key="idx" class="zip-box">
          {{ code }}
        </div>
      </div>
      <div ref="stampTargetRef" class="stamp-box">
        <img :src="stampImage" alt="2026马年邮票" class="stamp-image" />
      </div>
    </div>

    <!-- Content Row: Left slogan, Right address -->
    <div class="content-row">
      <!-- Left Side: Title + Slogan -->
      <div class="content-left">
        <h2 class="program-name">{{ name }}</h2>
        <div class="slogan-box">
          <span class="slogan-text">{{ remark }}</span>
        </div>
      </div>

      <!-- Right Side: Address lines -->
      <div class="content-right">
        <div class="address-zone">
          <div class="address-line">
            <span class="label">寄：</span>
            <span class="value">{{ senderDisplay }}</span>
          </div>
          <div class="address-line">
            <span class="label">收：</span>
            <span class="value">2026全体家人</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Footer -->
    <div class="footer-zone">
      <span class="vote-count">{{ votes }} 票</span>
    </div>
  </div>
</template>

<style lang="scss" scoped>
// Postcard base - Chinese postcard style (wider)
.postcard {
  position: relative;
  width: 100%;
  aspect-ratio: 1.5 / 1;
  background: #fdfcf0; // Parchment color
  border: 1px solid rgba(0, 0, 0, 0.1);
  box-shadow: 
    0 10px 25px rgba(0, 0, 0, 0.25),
    0 2px 5px rgba(0, 0, 0, 0.1);
  padding: 20px 24px;
  display: flex;
  flex-direction: column;
  overflow: visible; // Allows full shadows and stamps to bleed correctly
  transition: transform 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
  
  // Organic scattered look
  &:nth-child(odd) { transform: rotate(-1.2deg); }
  &:nth-child(even) { transform: rotate(0.8deg); }
  &:nth-child(3n) { transform: rotate(-0.5deg); }

  &:hover {
    transform: rotate(0deg) translateY(-5px) scale(1.02);
    z-index: 10;
    box-shadow: 0 15px 35px rgba(0, 0, 0, 0.4);
  }

  // Paper texture
  &::before {
    content: '';
    position: absolute;
    inset: 0;
    background-image: url("https://www.transparenttextures.com/patterns/pinstriped-suit.png");
    opacity: 0.05;
    pointer-events: none;
  }
}

// Stamps layer (accumulated postmarks)
.stamps-layer {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 100;
}

.postmark-wrapper {
  position: absolute;
  width: 110px;
  height: 110px;
  filter: drop-shadow(0 2px 4px rgba(185, 28, 28, 0.2));
  
  &.is-new {
    animation: stamp-fly-in 0.6s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards;
  }
}

@keyframes stamp-fly-in {
  0% {
    transform: translate(-50%, -50%) translate(var(--fly-x, -200px), var(--fly-y, -200px)) scale(3) rotate(var(--fly-rotate, -45deg));
    opacity: 0;
  }
  70% {
    transform: translate(-50%, -50%) scale(0.9);
    filter: drop-shadow(0 10px 20px rgba(185, 28, 28, 0.5));
    opacity: 1;
  }
  100% {
    transform: translate(-50%, -50%) scale(1);
    opacity: 0.95;
  }
}

// Top Row: Zip codes + Stamp
.top-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  position: relative;
  z-index: 2;
  margin-bottom: 16px;
}

.zip-codes {
  display: flex;
  gap: 4px;
}

.zip-box {
  width: 26px;
  height: 32px;
  border: 1.5px solid #b91c1c;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: 'Courier New', monospace;
  font-size: 16px;
  font-weight: 800;
  color: #1a1a1a;
  background: #fff;
  box-shadow: inset 0 1px 3px rgba(0,0,0,0.1);
}

.stamp-box {
  width: 100px;
  height: 100px;
  padding: 4px;
  background: white;
  border: 1px solid #e5e7eb;
  box-shadow: 0 2px 5px rgba(0,0,0,0.1);
  transform: rotate(2deg);
}

.stamp-image {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

// Content Row
.content-row {
  flex: 1;
  display: flex;
  flex-direction: row;
  justify-content: space-between;
  gap: 20px;
  position: relative;
  z-index: 2;
  min-height: 0; // Prevent overflow
}

// Left Side: Title + Slogan
.content-left {
  flex: 1.2;
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0; // Allow shrinking for text wrap
}

.program-name {
  font-family: 'SimSun', 'Songti SC', 'STSong', serif;
  font-size: 32px;
  font-weight: 900;
  color: #b91c1c;
  margin: 0;
  letter-spacing: 6px;
  text-shadow: 0.5px 0.5px 1px rgba(0,0,0,0.1);
  word-break: break-all;
}

.slogan-box {
  display: inline-block;
  padding: 8px 14px;
  align-self: flex-start;
  background: rgba(0, 0, 0, 0.02);
  border-left: 3px solid #b91c1c;
  border-radius: 2px;
  max-width: 100%;
}

.slogan-text {
  font-family: 'Kaiti', 'STKaiti', serif;
  font-size: 15px;
  color: #4b5563;
  line-height: 1.5;
  word-break: break-all;
  display: block;
}

// Right Side: Address
.content-right {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: flex-start; // Start from top area
  min-width: 200px;
  padding-top: 15%; // Approximately the golden ratio point of the content height
  padding-bottom: 30px; // Ensure space for vote count
}

.address-zone {
  width: 100%;
}

.address-line {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-bottom: 18px; // Slightly tighter for more refined look
  border-bottom: 1px solid rgba(0, 0, 0, 0.1);
  padding-bottom: 3px;

  &:last-child {
    margin-bottom: 0;
  }

  .label {
    font-family: 'SimSun', 'Songti SC', serif;
    font-size: 14px;
    color: #6b7280;
    min-width: 30px;
  }

  .value {
    font-family: 'Kaiti', 'STKaiti', serif;
    font-size: 18px;
    color: #1f2937;
    flex: 1;
    line-height: 1.2;
    transform: rotate(-0.5deg);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
}

// Footer Zone
.footer-zone {
  position: absolute;
  right: 15px;
  bottom: 15px;
  z-index: 5;

  .vote-count {
    font-family: 'SimSun', 'Songti SC', serif;
    font-size: 16px;
    font-weight: 800;
    color: #b91c1c;
    padding: 6px 14px;
    background: white;
    border: 1.5px solid #b91c1c;
    border-radius: 2px;
    box-shadow: 3px 3px 0 rgba(185, 28, 28, 0.1);
    white-space: nowrap;
  }
}
</style>
