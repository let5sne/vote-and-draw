<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted, nextTick } from 'vue';
import type { TourStep } from '../composables/useOnboarding';

const props = defineProps<{
  steps: TourStep[];
  show: boolean;
  currentStep: number;
}>();

const emit = defineEmits<{
  next: [];
  prev: [];
  skip: [];
  complete: [];
}>();

// Target element rect
const targetRect = ref<DOMRect | null>(null);
const tooltipRef = ref<HTMLElement | null>(null);

// Update target element position
function updateTargetRect() {
  const step = props.steps[props.currentStep];
  if (!step?.target) {
    targetRect.value = null;
    return;
  }
  const el = document.querySelector(step.target);
  if (el) {
    targetRect.value = el.getBoundingClientRect();
  } else {
    targetRect.value = null;
  }
}

// Computed styles for highlight
const highlightStyle = computed(() => {
  if (!targetRect.value) return {};
  const padding = 8;
  return {
    top: `${targetRect.value.top - padding}px`,
    left: `${targetRect.value.left - padding}px`,
    width: `${targetRect.value.width + padding * 2}px`,
    height: `${targetRect.value.height + padding * 2}px`,
  };
});

// Tooltip position with boundary check
const tooltipStyle = computed(() => {
  const step = props.steps[props.currentStep];
  if (!step) return {};

  // Center position (no target)
  if (!targetRect.value) {
    return {
      top: '50%',
      left: '50%',
      transform: 'translate(-50%, -50%)',
    };
  }

  const pos = step.position || 'bottom';
  const rect = targetRect.value;
  const gap = 16;
  const margin = 16; // Screen edge margin
  const tooltipWidth = 320;
  const screenWidth = window.innerWidth;

  // Calculate horizontal position with boundary check
  function getHorizontalPosition() {
    const centerX = rect.left + rect.width / 2;
    let left = centerX - tooltipWidth / 2;

    // Check left boundary
    if (left < margin) {
      left = margin;
    }
    // Check right boundary
    if (left + tooltipWidth > screenWidth - margin) {
      left = screenWidth - margin - tooltipWidth;
    }
    return `${left}px`;
  }

  switch (pos) {
    case 'top':
      return {
        bottom: `${window.innerHeight - rect.top + gap}px`,
        left: getHorizontalPosition(),
      };
    case 'bottom':
      return {
        top: `${rect.bottom + gap}px`,
        left: getHorizontalPosition(),
      };
    case 'left':
      return {
        top: `${rect.top + rect.height / 2}px`,
        right: `${screenWidth - rect.left + gap}px`,
        transform: 'translateY(-50%)',
      };
    case 'right':
      return {
        top: `${rect.top + rect.height / 2}px`,
        left: `${rect.right + gap}px`,
        transform: 'translateY(-50%)',
      };
    default:
      return {
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
      };
  }
});

// Arrow direction (opposite of tooltip position)
const arrowDirection = computed(() => {
  const step = props.steps[props.currentStep];
  if (!step?.target || !targetRect.value) return '';
  return step.position || 'bottom';
});

// Current step data
const currentStepData = computed(() => props.steps[props.currentStep]);
const isLastStep = computed(() => props.currentStep === props.steps.length - 1);
const isFirstStep = computed(() => props.currentStep === 0);

// Button text
const nextButtonText = computed(() => {
  if (isFirstStep.value) return '开始了解';
  if (isLastStep.value) return '开始投票';
  return '下一步';
});

function handleNext() {
  if (isLastStep.value) {
    emit('complete');
  } else {
    emit('next');
  }
}

// Watch for step changes
watch(() => props.currentStep, () => {
  nextTick(updateTargetRect);
});

watch(() => props.show, (val) => {
  if (val) {
    nextTick(updateTargetRect);
  }
});

// Handle resize
onMounted(() => {
  window.addEventListener('resize', updateTargetRect);
  window.addEventListener('scroll', updateTargetRect, true);
  if (props.show) {
    nextTick(updateTargetRect);
  }
});

onUnmounted(() => {
  window.removeEventListener('resize', updateTargetRect);
  window.removeEventListener('scroll', updateTargetRect, true);
});
</script>

<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="show" class="onboarding-overlay">
        <!-- Backdrop with hole -->
        <div class="backdrop" :class="{ 'has-target': !!targetRect }">
          <svg v-if="targetRect" class="backdrop-svg" width="100%" height="100%">
            <defs>
              <mask id="hole-mask">
                <rect width="100%" height="100%" fill="white" />
                <rect
                  :x="targetRect.left - 8"
                  :y="targetRect.top - 8"
                  :width="targetRect.width + 16"
                  :height="targetRect.height + 16"
                  rx="8"
                  fill="black"
                />
              </mask>
            </defs>
            <rect width="100%" height="100%" fill="rgba(0,0,0,0.75)" mask="url(#hole-mask)" />
          </svg>
          <div v-else class="backdrop-solid" />
        </div>

        <!-- Highlight border -->
        <div v-if="targetRect" class="highlight-border" :style="highlightStyle" />

        <!-- Tooltip -->
        <div ref="tooltipRef" class="tooltip" :style="tooltipStyle">
          <!-- Arrow -->
          <div v-if="arrowDirection" class="tooltip-arrow" :class="`arrow-${arrowDirection}`" />

          <!-- Content -->
          <div class="tooltip-content">
            <h3 v-if="currentStepData?.title" class="tooltip-title">
              {{ currentStepData.title }}
            </h3>
            <p class="tooltip-text">{{ currentStepData?.content }}</p>
          </div>

          <!-- Footer -->
          <div class="tooltip-footer">
            <div class="step-indicator">
              <span
                v-for="(_, idx) in steps"
                :key="idx"
                class="step-dot"
                :class="{ active: idx === currentStep, completed: idx < currentStep }"
              />
            </div>
            <div class="tooltip-actions">
              <button class="btn-skip" @click="$emit('skip')">跳过</button>
              <button class="btn-next" @click="handleNext">
                {{ nextButtonText }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style lang="scss" scoped>
@use '../assets/styles/variables.scss' as *;

.onboarding-overlay {
  position: fixed;
  inset: 0;
  z-index: 9999;
  pointer-events: auto;
}

.backdrop {
  position: absolute;
  inset: 0;
}

.backdrop-svg {
  position: absolute;
  inset: 0;
}

.backdrop-solid {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.75);
}

.highlight-border {
  position: fixed;
  border: 2px solid $color-gold;
  border-radius: 8px;
  box-shadow: 0 0 0 4px rgba($color-gold, 0.3);
  pointer-events: none;
  transition: all 0.3s ease;
}

.tooltip {
  position: fixed;
  min-width: 280px;
  max-width: 320px;
  background: #fff;
  border-radius: 12px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
  border: 2px solid $color-gold;
  z-index: 10000;
  overflow: hidden;
}

.tooltip-arrow {
  position: absolute;
  width: 12px;
  height: 12px;
  background: #fff;
  border: 2px solid $color-gold;
  transform: rotate(45deg);

  &.arrow-top {
    bottom: -8px;
    left: 50%;
    margin-left: -6px;
    border-top: none;
    border-left: none;
  }

  &.arrow-bottom {
    top: -8px;
    left: 50%;
    margin-left: -6px;
    border-bottom: none;
    border-right: none;
  }

  &.arrow-left {
    right: -8px;
    top: 50%;
    margin-top: -6px;
    border-top: none;
    border-left: none;
  }

  &.arrow-right {
    left: -8px;
    top: 50%;
    margin-top: -6px;
    border-bottom: none;
    border-right: none;
  }
}

.tooltip-content {
  padding: 16px 16px 12px;
}

.tooltip-title {
  margin: 0 0 8px;
  font-size: 16px;
  font-weight: 600;
  color: $color-primary;
}

.tooltip-text {
  margin: 0;
  font-size: 14px;
  line-height: 1.6;
  color: $color-text-primary;
}

.tooltip-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  background: #fafafa;
  border-top: 1px solid #eee;
}

.step-indicator {
  display: flex;
  gap: 6px;
}

.step-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #ddd;
  transition: all 0.2s ease;

  &.active {
    background: $color-gold;
    transform: scale(1.2);
  }

  &.completed {
    background: $color-primary;
  }
}

.tooltip-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
  white-space: nowrap;
}

.btn-skip {
  background: none;
  border: none;
  color: $color-text-muted;
  font-size: 14px;
  cursor: pointer;
  padding: 4px 8px;

  &:active {
    color: $color-text-secondary;
  }
}

.btn-next {
  background: linear-gradient(135deg, $color-gold 0%, $color-gold-dark 100%);
  border: none;
  color: #1a1a1a;
  font-size: 14px;
  font-weight: 600;
  padding: 8px 16px;
  border-radius: 20px;
  cursor: pointer;
  box-shadow: 0 2px 8px rgba($color-gold, 0.4);

  &:active {
    transform: scale(0.96);
  }
}

// Transitions
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.3s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
