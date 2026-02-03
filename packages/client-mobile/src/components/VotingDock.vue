<script setup lang="ts">
import { computed } from 'vue';
import { useVotingStore } from '../stores/voting';

const votingStore = useVotingStore();

// 奖项帧列表
const awardFrames = computed(() => {
  return votingStore.awards.map((award, index) => ({
    id: award.id,
    name: award.name,
    icon: award.icon,
    order: index + 1,
    isUsed: votingStore.isAwardUsed(award.id),
    isSelected: votingStore.selectedAwardId === award.id,
    votedProgram: votingStore.tickets[award.id] || null,
  }));
});

// 点击帧
function handleFrameClick(awardId: string) {
  if (votingStore.isAwardUsed(awardId)) {
    return;
  }
  if (votingStore.selectedAwardId === awardId) {
    votingStore.deselectAward();
  } else {
    votingStore.selectAward(awardId);
  }
}
</script>

<template>
  <div class="voting-dock" data-tour="voting-dock">
    <!-- 选中提示 -->
    <div v-if="votingStore.selectedAward" class="selection-hint">
      <span class="hint-icon">{{ votingStore.selectedAward.icon }}</span>
      <span class="hint-text">请点击节目投出「{{ votingStore.selectedAward.name }}」</span>
    </div>

    <!-- 电影胶片条 -->
    <div class="film-strip-outer">
      <!-- 胶片主体：利用 mask 实现齿孔镂空 -->
      <div class="film-strip">
        <!-- 边缘标记文字 -->
        <div class="film-header">
          <span class="film-brand">GALA FILM 400</span>
          <span class="film-info">SAFETY FILM</span>
        </div>
        
        <!-- 帧容器 -->
        <div class="frames-container">
          <div class="frames-scroll">
            <div
              v-for="(frame, index) in awardFrames"
              :key="frame.id"
              class="film-frame"
              :class="{
                'is-used': frame.isUsed,
                'is-selected': frame.isSelected,
              }"
              @click="handleFrameClick(frame.id)"
            >
              <div class="frame-content">
                <div class="frame-icon">{{ frame.icon }}</div>
                <div class="frame-name">{{ frame.name }}</div>
                <div v-if="frame.isUsed" class="voted-mark">已投</div>
              </div>
              <!-- 底部帧号 -->
              <div class="frame-footer">
                <span class="frame-number">{{ String(index + 1).padStart(2, '0') }}</span>
                <span class="frame-dots">...</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
@use '../assets/styles/variables.scss' as *;

.voting-dock {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  z-index: $z-index-fixed;
  padding-bottom: env(safe-area-inset-bottom);
  pointer-events: none; // 只有内部按钮可点击，避免遮挡页面背景滚动感
}

.selection-hint {
  pointer-events: auto;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  background: linear-gradient(135deg, $color-gold 0%, #b8860b 100%);
  color: #1a1a1a;
  padding: 8px 20px;
  margin: 0 20px 12px;
  border-radius: 20px;
  font-weight: 600;
  box-shadow: 0 4px 15px rgba(0, 0, 0, 0.3);
  animation: slide-up 0.3s ease-out;
}

@keyframes slide-up {
  from { transform: translateY(20px); opacity: 0; }
  to { transform: translateY(0); opacity: 1; }
}

.film-strip-outer {
  pointer-events: auto;
  padding: 10px 0 0;
  background: transparent;
}

.film-strip {
  position: relative;
  background: #000;
  color: #fff;
  padding: 24px 0;
  
  // ==========================================
  // 无缝复刻：齿孔紧贴边缘黑边 (Gapless)
  // ==========================================
  $hole-w: 12px;
  $hole-h: 14px;
  $hole-gap: 5px;
  $total-step: $hole-w + $hole-gap;
  $border-h: 4px; // 稍微加粗一点边缘
  
  -webkit-mask-image: 
    linear-gradient(black, black), // 1. 顶部最外沿黑边
    repeating-linear-gradient(to right, transparent, transparent $hole-w, black $hole-w, black $total-step), // 2. 上排齿孔
    linear-gradient(black, black), // 3. 中间胶片主体
    repeating-linear-gradient(to right, transparent, transparent $hole-w, black $hole-w, black $total-step), // 4. 下排齿孔
    linear-gradient(black, black); // 5. 底部最外沿黑边
    
  -webkit-mask-size: 
    100% $border-h,
    100% $hole-h,
    100% calc(100% - #{2 * $border-h + 2 * $hole-h}), // 移除 inner-gap，严丝合缝
    100% $hole-h,
    100% $border-h;
    
  -webkit-mask-position: 
    0 0, 
    0 #{$border-h}, // 齿孔直接紧跟黑边
    0 50%, 
    0 calc(100% - #{$border-h}), // 底部同理
    0 100%;
    
  -webkit-mask-repeat: no-repeat, repeat-x, no-repeat, repeat-x, no-repeat;
  
  &::before {
    content: '';
    position: absolute;
    inset: 0;
    background: transparent;
    pointer-events: none;
    z-index: -1;
  }
}

.film-header {
  position: absolute;
  top: 24px; // 根据实际贴合后的视觉位置微调
  width: 100%;
  display: flex;
  justify-content: space-between;
  padding: 0 40px;
  font-family: 'Courier New', monospace;
  font-size: 6px;
  color: rgba($color-gold, 0.25);
  letter-spacing: 4px;
  text-transform: uppercase;
  font-weight: 600;
}

.frames-container {
  overflow-x: auto;
  overflow-y: hidden;
  scrollbar-width: none;
  &::-webkit-scrollbar { display: none; }
}

.frames-scroll {
  display: flex;
  padding: 0 10px;
  min-width: max-content;
}

.film-frame {
  width: 80px;
  height: 80px;
  border-right: 2px solid #151515;
  border-left: 2px solid #050505;
  display: flex;
  flex-direction: column;
  position: relative;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  overflow: hidden;

  .frame-content {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;
    background: #111;
    margin: 2px;
    border-radius: 2px;
    box-shadow: inset 0 0 10px rgba(0,0,0,0.8);
    transition: inherit;
    position: relative;
    z-index: 1;
  }

  .frame-icon {
    font-size: 24px;
    filter: drop-shadow(0 0 5px rgba(0,0,0,0.5));
  }

  .frame-name {
    font-size: 12px;
    color: #fff; // 响应建议：黑底白字，极致清晰
    font-family: 'Kaiti', serif;
    text-shadow: 0 1px 2px rgba(0,0,0,0.8);
  }

  .voted-mark {
    position: absolute;
    top: 4px;
    right: 4px;
    font-size: 10px;
    color: #4ade80;
    background: rgba(0, 0, 0, 0.7);
    padding: 1px 4px;
    border-radius: 4px;
    font-weight: bold;
    border: 1px solid rgba(74, 222, 128, 0.3);
    box-shadow: 0 0 8px rgba(0,0,0,0.5);
    z-index: 10;
  }

  .frame-footer {
    height: 14px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 6px;
    font-family: 'Courier New', monospace;
    font-size: 9px;
    color: #666;
  }

  // 状态处理
  &.is-used {
    opacity: 0.6;
    .frame-content {
      background: #081108; // 微微泛绿，模拟冲洗感
    }
  }

  &.is-selected {
    transform: scale(1.05) translateY(-5px);
    z-index: 10;
    border-color: rgba($color-gold, 0.5);
    
    .frame-content {
      background: radial-gradient(circle at center, rgba($color-gold, 0.3) 0%, #111 80%);
      box-shadow: 
        0 0 20px rgba($color-gold, 0.2),
        inset 0 0 15px rgba($color-gold, 0.1);
    }
    
    .frame-name { color: #fff; font-weight: bold; }
    
    .frame-number { color: $color-gold; text-shadow: 0 0 5px $color-gold; }
  }

  &:active { transform: scale(0.95); }
}
</style>
