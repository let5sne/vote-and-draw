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
    // 已使用的奖项，显示已投状态
    return;
  }

  if (votingStore.selectedAwardId === awardId) {
    votingStore.deselectAward();
  } else {
    votingStore.selectAward(awardId);
  }
}

// 获取节目简称
function getProgramShortName(programId: string | null): string {
  if (!programId) return '';
  const program = votingStore.programs.find(p => p.id === programId);
  return program ? program.name.slice(0, 2) : '';
}
</script>

<template>
  <div class="voting-dock">
    <!-- 选中提示 -->
    <div v-if="votingStore.selectedAward" class="selection-hint">
      <span class="hint-icon">{{ votingStore.selectedAward.icon }}</span>
      <span class="hint-text">请点击节目投出「{{ votingStore.selectedAward.name }}」</span>
    </div>

    <!-- 电影胶片条 -->
    <div class="film-strip">
      <!-- 上方齿孔 -->
      <div class="sprocket-row top">
        <div v-for="n in Math.max(awardFrames.length + 2, 8)" :key="'top-' + n" class="sprocket-hole"></div>
      </div>
      
      <!-- 帧容器（可横向滑动） -->
      <div class="frames-container">
        <div class="frames-scroll">
          <div
            v-for="frame in awardFrames"
            :key="frame.id"
            class="film-frame"
            :class="{
              'is-used': frame.isUsed,
              'is-selected': frame.isSelected,
            }"
            @click="handleFrameClick(frame.id)"
          >
            <div class="frame-icon">{{ frame.icon }}</div>
            <div class="frame-name">{{ frame.name.slice(0, 4) }}</div>
            <div v-if="frame.isUsed" class="voted-program">
              已投出
            </div>
          </div>
        </div>
      </div>

      <!-- 下方齿孔 -->
      <div class="sprocket-row bottom">
        <div v-for="n in Math.max(awardFrames.length + 2, 8)" :key="'bottom-' + n" class="sprocket-hole"></div>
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
}

// 选中提示
.selection-hint {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  background: linear-gradient(135deg, $color-gold 0%, #b8860b 100%);
  color: #1a1a1a;
  padding: 8px 16px;
  margin: 0 16px 8px;
  border-radius: 20px;
  font-weight: 600;
  animation: pulse-hint 1.5s ease-in-out infinite;
}

.hint-icon {
  font-size: 18px;
}

.hint-text {
  font-size: 13px;
}

@keyframes pulse-hint {
  0%, 100% {
    box-shadow: 0 4px 12px rgba($color-gold, 0.4);
  }
  50% {
    box-shadow: 0 4px 20px rgba($color-gold, 0.6);
  }
}

.film-strip {
  background: linear-gradient(180deg, #1a1a1a 0%, #2a2a2a 50%, #1a1a1a 100%);
  border-top: 2px solid rgba($color-gold, 0.3);
  box-shadow: 0 -10px 30px rgba(0, 0, 0, 0.5);
  padding: 0;
}

// 齿孔行
.sprocket-row {
  display: flex;
  justify-content: space-around;
  padding: 0 12px;
  height: 10px;
  background: #111;
  
  &.top {
    border-bottom: 1px solid #333;
  }
  
  &.bottom {
    border-top: 1px solid #333;
  }
}

.sprocket-hole {
  width: 6px;
  height: 5px;
  background: #0a0a0a;
  border-radius: 1px;
  box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.8);
  margin: 2.5px 0;
}

// 帧容器
.frames-container {
  overflow-x: auto;
  overflow-y: hidden;
  scrollbar-width: none;
  -ms-overflow-style: none;
  
  &::-webkit-scrollbar {
    display: none;
  }
}

.frames-scroll {
  display: flex;
  padding: 8px 12px;
  gap: 8px;
  min-width: max-content;
}

// 胶片帧（奖项）
.film-frame {
  width: 64px;
  height: 72px;
  background: linear-gradient(135deg, #2a2a2a 0%, #1a1a1a 100%);
  border: 1px solid #444;
  border-radius: 3px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.2s ease;
  position: relative;
  flex-shrink: 0;
  
  &:active {
    transform: scale(0.95);
  }
  
  // 已使用
  &.is-used {
    background: linear-gradient(135deg, #1a3a1a 0%, #0a2a0a 100%);
    border-color: #2a5a2a;
    opacity: 0.8;
    
    .frame-icon {
      opacity: 0.6;
    }
    
    .frame-name {
      color: #4a8a4a;
    }
  }
  
  // 选中状态
  &.is-selected {
    background: linear-gradient(135deg, $color-primary 0%, $color-primary-dark 100%);
    border-color: $color-gold;
    box-shadow: 
      0 0 12px rgba($color-gold, 0.5),
      inset 0 1px 2px rgba(255, 255, 255, 0.2);
    transform: translateY(-4px);
    
    .frame-name {
      color: $color-gold;
    }
  }
}

.frame-icon {
  font-size: 22px;
  line-height: 1;
}

.frame-name {
  font-size: 10px;
  color: #888;
  margin-top: 4px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 58px;
  text-align: center;
}

.voted-program {
  font-size: 9px;
  color: #4a8a4a;
  margin-top: 2px;
}
</style>
