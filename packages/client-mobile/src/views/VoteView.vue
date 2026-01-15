<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useVotingStore } from '../stores/voting';
import { useConnectionStore } from '../stores/connection';
import VotingDock from '../components/VotingDock.vue';
import ProgramCard from '../components/ProgramCard.vue';

const votingStore = useVotingStore();
const connectionStore = useConnectionStore();

// 节目列表（从后端获取，这里先用 mock 数据）
const programs = ref([
  { id: 'p1', name: '龙腾四海', team: '市场部', coverImage: '' },
  { id: 'p2', name: '金马奔腾', team: '技术部', coverImage: '' },
  { id: 'p3', name: '春风得意', team: '人力资源部', coverImage: '' },
  { id: 'p4', name: '鸿运当头', team: '财务部', coverImage: '' },
  { id: 'p5', name: '马到成功', team: '运营部', coverImage: '' },
  { id: 'p6', name: '一马当先', team: '产品部', coverImage: '' },
  { id: 'p7', name: '万马奔腾', team: '设计部', coverImage: '' },
  { id: 'p8', name: '龙马精神', team: '销售部', coverImage: '' },
]);

const isLoading = ref(false);

onMounted(() => {
  if (!connectionStore.isConnected) {
    connectionStore.connect();
  }
});
</script>

<template>
  <div class="vote-view">
    <!-- Header -->
    <header class="page-header">
      <h1 class="page-title">节目投票</h1>
      <div class="progress-ring">
        <svg viewBox="0 0 36 36" class="circular-progress">
          <path class="circle-bg" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
          <path class="circle-progress" :stroke-dasharray="`${(votingStore.usedTickets.length / 7) * 100}, 100`"
            d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
        </svg>
        <span class="progress-text">{{ votingStore.usedTickets.length }}/7</span>
      </div>
    </header>

    <!-- Program List -->
    <main class="program-list">
      <ProgramCard
        v-for="program in programs"
        :key="program.id"
        :program-id="program.id"
        :program-name="program.name"
        :team-name="program.team"
        :cover-image="program.coverImage"
      />
    </main>

    <!-- Voting Dock -->
    <VotingDock />
  </div>
</template>

<style lang="scss" scoped>
@use '../assets/styles/variables.scss' as *;

.vote-view {
  min-height: 100vh;
  background: $color-bg-primary;
  padding-bottom: 120px;
}

.page-header {
  background: $color-surface-glass;
  backdrop-filter: $backdrop-blur;
  -webkit-backdrop-filter: $backdrop-blur;
  padding: $spacing-lg;
  padding-top: calc(env(safe-area-inset-top) + #{$spacing-lg});
  display: flex;
  justify-content: space-between;
  align-items: center;
  position: sticky;
  top: 0;
  z-index: $z-index-sticky;
}

.page-title {
  font-size: $font-size-2xl;
  font-weight: bold;
  color: $color-text-inverse;
}

.progress-ring {
  position: relative;
  width: 48px;
  height: 48px;
}

.circular-progress {
  width: 100%;
  height: 100%;
  transform: rotate(-90deg);
}

.circle-bg {
  fill: none;
  stroke: rgba(255, 255, 255, 0.3);
  stroke-width: 3;
}

.circle-progress {
  fill: none;
  stroke: $color-gold;
  stroke-width: 3;
  stroke-linecap: round;
  transition: stroke-dasharray 0.3s ease;
}

.progress-ring .progress-text {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  font-size: $font-size-xs;
  font-weight: bold;
  color: $color-text-inverse;
}

.program-list {
  padding: $spacing-md;
  display: flex;
  flex-direction: column;
  gap: $spacing-lg;
}
</style>
