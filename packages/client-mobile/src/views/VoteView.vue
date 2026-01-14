<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { useConnectionStore } from '../stores/connection';
import { VOTE_CATEGORIES } from '@gala/shared/types';
import type { VoteCategory } from '@gala/shared/types';

const router = useRouter();
const connectionStore = useConnectionStore();

// Category display info
const categoryInfo: Record<VoteCategory, { name: string; icon: string; color: string }> = {
  best_employee: { name: '最佳员工', icon: 'star-o', color: '#c41230' },
  best_team: { name: '最佳团队', icon: 'friends-o', color: '#d4a84b' },
  best_newcomer: { name: '最佳新人', icon: 'fire-o', color: '#52c41a' },
  best_innovation: { name: '最佳创新', icon: 'bulb-o', color: '#1890ff' },
  best_service: { name: '最佳服务', icon: 'service-o', color: '#722ed1' },
  best_collaboration: { name: '最佳协作', icon: 'cluster-o', color: '#fa8c16' },
  best_leadership: { name: '最佳领导力', icon: 'medal-o', color: '#eb2f96' },
};

const categories = computed(() => {
  return VOTE_CATEGORIES.map((category) => ({
    id: category,
    ...categoryInfo[category],
    voted: connectionStore.votedCategories.includes(category),
  }));
});

const votedCount = computed(() => connectionStore.votedCategories.length);
const totalCategories = VOTE_CATEGORIES.length;

function goToCategory(category: VoteCategory) {
  router.push(`/vote/${category}`);
}

function goToResults() {
  router.push('/result');
}
</script>

<template>
  <div class="vote-view safe-area-top safe-area-bottom">
    <!-- Header -->
    <div class="header">
      <h1 class="title">投票评选</h1>
      <div class="progress-info">
        <span class="progress-text">已投 {{ votedCount }}/{{ totalCategories }}</span>
        <van-progress
          :percentage="(votedCount / totalCategories) * 100"
          :show-pivot="false"
          color="#c41230"
          track-color="#f5f5f5"
          stroke-width="6"
        />
      </div>
    </div>

    <!-- Category list -->
    <div class="category-list">
      <div
        v-for="category in categories"
        :key="category.id"
        class="category-card"
        :class="{ voted: category.voted }"
        @click="goToCategory(category.id)"
      >
        <div class="card-icon" :style="{ backgroundColor: category.color + '15' }">
          <van-icon :name="category.icon" :color="category.color" size="28" />
        </div>
        <div class="card-content">
          <h3 class="card-title">{{ category.name }}</h3>
          <p class="card-status">
            <template v-if="category.voted">
              <van-icon name="success" color="#52c41a" />
              <span class="voted-text">已投票</span>
            </template>
            <template v-else>
              <span class="pending-text">待投票</span>
            </template>
          </p>
        </div>
        <van-icon name="arrow" class="card-arrow" color="#999" />
      </div>
    </div>

    <!-- Bottom action -->
    <div class="bottom-action">
      <van-button
        type="primary"
        block
        round
        :disabled="votedCount === 0"
        @click="goToResults"
      >
        查看投票结果
      </van-button>
    </div>
  </div>
</template>

<style lang="scss" scoped>
@import '../assets/styles/variables.scss';

.vote-view {
  min-height: 100vh;
  background: $color-bg-primary;
  padding-bottom: 80px;
}

.header {
  background: linear-gradient(135deg, $color-primary 0%, $color-primary-dark 100%);
  color: $color-text-inverse;
  padding: $spacing-lg;
  padding-top: calc(env(safe-area-inset-top) + #{$spacing-lg});

  .title {
    font-size: $font-size-2xl;
    font-weight: bold;
    margin-bottom: $spacing-md;
  }

  .progress-info {
    .progress-text {
      display: block;
      font-size: $font-size-sm;
      margin-bottom: $spacing-xs;
      opacity: 0.9;
    }

    :deep(.van-progress) {
      background: rgba(255, 255, 255, 0.3);

      .van-progress__portion {
        background: $color-gold;
      }
    }
  }
}

.category-list {
  padding: $spacing-md;
  display: flex;
  flex-direction: column;
  gap: $spacing-sm;
}

.category-card {
  display: flex;
  align-items: center;
  background: $color-bg-card;
  border-radius: $radius-lg;
  padding: $spacing-md;
  box-shadow: $shadow-sm;
  transition: all $transition-normal;

  &:active {
    transform: scale(0.98);
    box-shadow: $shadow-md;
  }

  &.voted {
    background: linear-gradient(135deg, #f6ffed 0%, #ffffff 100%);
    border: 1px solid #b7eb8f;
  }

  .card-icon {
    width: 52px;
    height: 52px;
    border-radius: $radius-md;
    display: flex;
    align-items: center;
    justify-content: center;
    margin-right: $spacing-md;
  }

  .card-content {
    flex: 1;

    .card-title {
      font-size: $font-size-lg;
      font-weight: 500;
      color: $color-text-primary;
      margin-bottom: $spacing-xs;
    }

    .card-status {
      display: flex;
      align-items: center;
      gap: $spacing-xs;
      font-size: $font-size-sm;

      .voted-text {
        color: $color-success;
      }

      .pending-text {
        color: $color-text-muted;
      }
    }
  }

  .card-arrow {
    margin-left: $spacing-sm;
  }
}

.bottom-action {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  padding: $spacing-md;
  padding-bottom: calc(env(safe-area-inset-bottom) + #{$spacing-md});
  background: $color-bg-card;
  box-shadow: 0 -2px 10px rgba(0, 0, 0, 0.05);

  :deep(.van-button--primary) {
    background: linear-gradient(135deg, $color-primary-light 0%, $color-primary 100%);
    border: none;
  }

  :deep(.van-button--disabled) {
    opacity: 0.5;
  }
}
</style>
