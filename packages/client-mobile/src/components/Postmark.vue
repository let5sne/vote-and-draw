<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';

interface Props {
  awardName: string;
  awardIcon?: string;
  userName?: string;
  color?: 'red' | 'gold';
}

const props = withDefaults(defineProps<Props>(), {
  awardIcon: '🏅',
  userName: '',
  color: 'red',
});

// Random imperfections for realism
const rotation = ref(0);
const inkOpacity = ref(0.9);

onMounted(() => {
  // Random rotation between -15 and +15 degrees
  rotation.value = (Math.random() - 0.5) * 30;
  // Random opacity between 0.85 and 0.95
  inkOpacity.value = 0.85 + Math.random() * 0.1;
});

const inkColor = computed(() => {
  return props.color === 'gold' ? '#D4A84B' : '#C21F30';
});

const currentDate = computed(() => {
  const now = new Date();
  return `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}`;
});
</script>

<template>
  <div
    class="postmark"
    :class="[`postmark--${color}`]"
    :style="{
      transform: `rotate(${rotation}deg)`,
      opacity: inkOpacity,
    }"
  >
    <!-- Circular Date Stamp Design -->
    <svg
      viewBox="0 0 120 120"
      class="postmark-svg"
      xmlns="http://www.w3.org/2000/svg"
    >
      <!-- Outer Ring -->
      <circle
        cx="60"
        cy="60"
        r="54"
        fill="none"
        :stroke="inkColor"
        stroke-width="3"
      />

      <!-- Inner Ring -->
      <circle
        cx="60"
        cy="60"
        r="46"
        fill="none"
        :stroke="inkColor"
        stroke-width="1.5"
      />

      <!-- Top Arc Text (Award Name) -->
      <defs>
        <path
          id="topArc"
          d="M 15,60 A 45,45 0 0,1 105,60"
          fill="none"
        />
        <path
          id="bottomArc"
          d="M 105,60 A 45,45 0 0,1 15,60"
          fill="none"
        />
      </defs>

      <text
        :fill="inkColor"
        font-size="11"
        font-weight="bold"
        font-family="'Noto Serif SC', serif"
        letter-spacing="2"
      >
        <textPath href="#topArc" startOffset="50%" text-anchor="middle">
          {{ awardName }}
        </textPath>
      </text>

      <!-- Bottom Arc Text (Date & User) -->
      <text
        :fill="inkColor"
        font-size="8"
        font-family="'Courier New', monospace"
      >
        <textPath href="#bottomArc" startOffset="50%" text-anchor="middle">
          {{ currentDate }}{{ userName ? ` · ${userName}` : '' }}
        </textPath>
      </text>

      <!-- Center Icon -->
      <text
        x="60"
        y="68"
        text-anchor="middle"
        font-size="28"
        class="center-icon"
      >
        {{ awardIcon }}
      </text>

      <!-- Decorative Stars -->
      <text x="20" y="64" :fill="inkColor" font-size="8">★</text>
      <text x="95" y="64" :fill="inkColor" font-size="8">★</text>
    </svg>

    <!-- Grunge Texture Overlay -->
    <div class="grunge-overlay"></div>
  </div>
</template>

<style lang="scss" scoped>
@use '../assets/styles/variables.scss' as *;

.postmark {
  position: relative;
  width: 80px;
  height: 80px;
  // CRITICAL: Multiply blend mode for ink absorption effect
  mix-blend-mode: multiply;
  animation: stamp-reveal 0.3s ease-out forwards;
  transform-origin: center center;
}

.postmark-svg {
  width: 100%;
  height: 100%;
  display: block;
}

.center-icon {
  // Emoji doesn't take fill color, but we can adjust opacity
  opacity: 0.9;
}

// Grunge texture for realistic ink imperfection
.grunge-overlay {
  position: absolute;
  inset: 0;
  background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 100 100' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)' opacity='0.12'/%3E%3C/svg%3E");
  mix-blend-mode: overlay;
  pointer-events: none;
  border-radius: 50%;
}

// Color variants
.postmark--red {
  .postmark-svg {
    filter: drop-shadow(0 0 1px rgba(194, 31, 48, 0.3));
  }
}

.postmark--gold {
  .postmark-svg {
    filter: drop-shadow(0 0 1px rgba(212, 168, 75, 0.3));
  }
}

@keyframes stamp-reveal {
  0% {
    opacity: 0;
    transform: scale(1.2) rotate(var(--rotation, 0deg));
  }
  50% {
    opacity: 1;
    transform: scale(0.95) rotate(var(--rotation, 0deg));
  }
  100% {
    opacity: var(--ink-opacity, 0.9);
    transform: scale(1) rotate(var(--rotation, 0deg));
  }
}
</style>
